import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BarChart3,
  Building2,
  Database,
  FileText,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  X,
} from 'lucide-react';
import { AnalyzerView } from './components/AnalyzerView';
import { CorpusView } from './components/CorpusView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExperimentsView } from './components/ExperimentsView';
import { InstitutionalView } from './components/InstitutionalView';
import { OverviewView } from './components/OverviewView';
import { ReportsView } from './components/ReportsView';
import {
  DEMO_CORPUS,
  DEMO_ENERGY_FEEDBACK,
  DEMO_EXPERIMENTS,
  DEMO_REPORTS,
} from './data/demoData';
import {
  auth,
  db,
  ensureUserProfile,
  handleFirestoreError,
  isBootstrapAdminEmail,
  makeDocId,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import type { ParsedPhraseInput } from './lib/metrics';
import {
  LEVEL_META,
  ROLE_LABELS,
  type AnalysisResult,
  type CorpusPhrase,
  type Emo6Class,
  type EnergyCategory,
  type EnergyFeedbackRecord,
  type EnergyRegion,
  type FeedbackSeverity,
  type FeedbackStatus,
  type ModelExperiment,
  type OptionalEmo6Class,
  type PhraseStatus,
  type PlatformLevel,
  type ResearchReport,
  type UserProfile,
  type ViewId,
} from './types/emo6';

const NAV_ITEMS: { id: ViewId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
  { id: 'analyzer', label: 'محلل الجمل العراقية', icon: MessageSquareText },
  { id: 'corpus', label: 'قاعدة العبارات الموسومة', icon: Database },
  { id: 'experiments', label: 'مختبر مقارنة النماذج', icon: BarChart3 },
  { id: 'reports', label: 'التقارير البحثية', icon: FileText },
  { id: 'institutional', label: 'مزودو الطاقة (المستوى 3)', icon: Building2 },
];

const VIEW_TITLES: Record<ViewId, string> = {
  overview: 'نظرة عامة',
  analyzer: 'محلل الجمل العراقية',
  corpus: 'قاعدة العبارات الموسومة',
  experiments: 'مختبر مقارنة النماذج',
  reports: 'التقارير البحثية',
  institutional: 'التشغيل المؤسسي لمزودي الطاقة',
};

function Emo6Workspace() {
  const [level, setLevel] = useState<PlatformLevel>('demo');
  const [activeView, setActiveView] = useState<ViewId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState('');
  const [dataLoading, setDataLoading] = useState(false);

  // Demo (Level 1) in-memory state
  const [demoCorpus, setDemoCorpus] = useState<CorpusPhrase[]>(DEMO_CORPUS);
  const [demoExperiments, setDemoExperiments] = useState<ModelExperiment[]>(DEMO_EXPERIMENTS);
  const [demoReports, setDemoReports] = useState<ResearchReport[]>(DEMO_REPORTS);
  const [demoFeedback, setDemoFeedback] = useState<EnergyFeedbackRecord[]>(DEMO_ENERGY_FEEDBACK);
  const [demoAnalyses, setDemoAnalyses] = useState<AnalysisResult[]>([]);

  // Live Firestore (Level 2 & 3) state
  const [liveCorpus, setLiveCorpus] = useState<CorpusPhrase[]>([]);
  const [liveExperiments, setLiveExperiments] = useState<ModelExperiment[]>([]);
  const [liveReports, setLiveReports] = useState<ResearchReport[]>([]);
  const [liveFeedback, setLiveFeedback] = useState<EnergyFeedbackRecord[]>([]);
  const [liveAnalyses, setLiveAnalyses] = useState<AnalysisResult[]>([]);

  const isAdmin = Boolean(
    userProfile?.role === 'admin' ||
      (user?.emailVerified && isBootstrapAdminEmail(user?.email))
  );
  const isResearcherOrAdmin = Boolean(isAdmin || userProfile?.role === 'researcher');
  const isInstitutionalOrAdmin = Boolean(isAdmin || userProfile?.role === 'institutional');

  const isLiveMode = level !== 'demo' && Boolean(user);

  const activeCorpus = isLiveMode ? liveCorpus : demoCorpus;
  const activeExperiments = isLiveMode ? liveExperiments : demoExperiments;
  const activeReports = isLiveMode ? liveReports : demoReports;
  const activeFeedback = isLiveMode ? liveFeedback : demoFeedback;
  const activeAnalyses = isLiveMode ? liveAnalyses : demoAnalyses;

  // Listen to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const profile = await ensureUserProfile(nextUser);
          setUserProfile(profile);
        } catch (err) {
          console.error('Failed to ensure profile:', err);
        }
      } else {
        setUserProfile(null);
        setLiveCorpus([]);
        setLiveExperiments([]);
        setLiveReports([]);
        setLiveFeedback([]);
        setLiveAnalyses([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load Firestore data when authenticated and switching into Level 2 / 3
  useEffect(() => {
    if (!authReady || !user || level === 'demo') return;
    let cancelled = false;

    async function loadLiveWorkspace() {
      setDataLoading(true);
      try {
        const uid = user!.uid;

        // 1. Corpus
        const corpusQ = isResearcherOrAdmin
          ? query(collection(db, 'corpus'), limit(200))
          : query(collection(db, 'corpus'), where('ownerId', '==', uid), limit(200));
        const corpusSnap = await getDocs(corpusQ);
        if (!cancelled) {
          setLiveCorpus(
            corpusSnap.docs.map((d) => {
              const x = d.data();
              return {
                id: d.id,
                ownerId: String(x.ownerId || ''),
                text: String(x.text || ''),
                primaryEmotion: x.primaryEmotion as Emo6Class,
                secondaryEmotion: (x.secondaryEmotion || 'none') as OptionalEmo6Class,
                dialectRegion: x.dialectRegion,
                domain: x.domain,
                status: x.status as PhraseStatus,
                batchId: String(x.batchId || ''),
                sourceNote: String(x.sourceNote || ''),
                reviewerId: String(x.reviewerId || ''),
                reviewerEmotion: (x.reviewerEmotion || 'none') as OptionalEmo6Class,
                linguisticNotes: String(x.linguisticNotes || ''),
              };
            })
          );
        }

        // 2. Experiments
        const expQ = isResearcherOrAdmin
          ? query(collection(db, 'experiments'), limit(100))
          : query(collection(db, 'experiments'), where('ownerId', '==', uid), limit(100));
        const expSnap = await getDocs(expQ);
        if (!cancelled) {
          setLiveExperiments(
            expSnap.docs.map((d) => {
              const x = d.data();
              return {
                id: d.id,
                ownerId: String(x.ownerId || ''),
                title: String(x.title || ''),
                modelFamily: x.modelFamily,
                datasetVersion: String(x.datasetVersion || ''),
                trainCount: Number(x.trainCount || 0),
                valCount: Number(x.valCount || 0),
                testCount: Number(x.testCount || 0),
                accuracy: Number(x.accuracy || 0),
                macroF1: Number(x.macroF1 || 0),
                weightedF1: Number(x.weightedF1 || 0),
                precision: Number(x.precision || 0),
                recall: Number(x.recall || 0),
                cohenKappa: Number(x.cohenKappa || 0),
                humanReviewedPct: Number(x.humanReviewedPct || 0),
                isIndependentTestSet: Boolean(x.isIndependentTestSet),
                validationStatus: x.validationStatus,
                notes: String(x.notes || ''),
              };
            })
          );
        }

        // 3. Reports
        const repQ = isAdmin
          ? query(collection(db, 'reports'), limit(50))
          : isInstitutionalOrAdmin
            ? query(collection(db, 'reports'), where('level', '==', 'institutional'), limit(50))
            : query(collection(db, 'reports'), where('ownerId', '==', uid), limit(50));
        const repSnap = await getDocs(repQ);
        if (!cancelled) {
          setLiveReports(
            repSnap.docs.map((d) => {
              const x = d.data();
              return {
                id: d.id,
                ownerId: String(x.ownerId || ''),
                title: String(x.title || ''),
                level: x.level,
                organization: String(x.organization || ''),
                periodLabel: String(x.periodLabel || ''),
                summary: String(x.summary || ''),
                methodologyNotes: String(x.methodologyNotes || ''),
                emo6DisclaimerAccepted: Boolean(x.emo6DisclaimerAccepted),
                corpusSize: Number(x.corpusSize || 0),
                verifiedPct: Number(x.verifiedPct || 0),
                bestMacroF1: Number(x.bestMacroF1 || 0),
              };
            })
          );
        }

        // 4. Energy feedback
        const fbQ = isInstitutionalOrAdmin
          ? query(collection(db, 'energy_feedback'), limit(100))
          : query(collection(db, 'energy_feedback'), where('ownerId', '==', uid), limit(100));
        const fbSnap = await getDocs(fbQ);
        if (!cancelled) {
          setLiveFeedback(
            fbSnap.docs.map((d) => {
              const x = d.data();
              return {
                id: d.id,
                ownerId: String(x.ownerId || ''),
                region: x.region as EnergyRegion,
                category: x.category as EnergyCategory,
                summary: String(x.summary || ''),
                primaryEmotion: x.primaryEmotion as Emo6Class,
                severity: x.severity as FeedbackSeverity,
                status: x.status as FeedbackStatus,
              };
            })
          );
        }

        // 5. Saved Analyses
        const anQ = isAdmin
          ? query(collection(db, 'analyses'), limit(50))
          : query(collection(db, 'analyses'), where('ownerId', '==', uid), limit(50));
        const anSnap = await getDocs(anQ);
        if (!cancelled) {
          setLiveAnalyses(
            anSnap.docs.map((d) => {
              const x = d.data();
              return {
                id: d.id,
                inputText: String(x.inputText || ''),
                domain: x.domain,
                primaryEmotion: x.primaryEmotion as Emo6Class,
                secondaryEmotion: (x.secondaryEmotion || 'none') as OptionalEmo6Class,
                confidence: Number(x.confidence || 0),
                ambiguityFlag: Boolean(x.ambiguityFlag),
                ambiguityNote: '',
                detectedDialectRegion: x.dialectRegion,
                probabilityDistribution: x.scores,
                valence: 0,
                arousal: 0.5,
                linguisticMarkers: [],
                linguisticExplanation: String(x.linguisticExplanation || ''),
                educationalResponse: {
                  strategyTitle: 'استجابة محفوظة',
                  empatheticReply: String(x.educationalResponse || ''),
                  actionSteps: [],
                  escalationLevel: 'routine',
                },
                modelBaselineNote: '',
                modelUsed: String(x.modelUsed || 'gemini-helium'),
                analyzedAt: '',
              };
            })
          );
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed loading Firestore workspace:', err);
          setAuthError('تعذر جلب بعض البيانات من قاعدة البيانات. يرجى التحقق من الصلاحيات.');
        }
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    }

    void loadLiveWorkspace();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, level, isAdmin, isResearcherOrAdmin, isInstitutionalOrAdmin]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithGoogle();
      if (level === 'demo') setLevel('research');
    } catch (err) {
      setAuthError(
        err instanceof Error ? 'تعذر إتمام تسجيل الدخول عبر Google.' : 'خطأ في المصادقة.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setLevel('demo');
  };

  // --- Handlers ---
  const handleSaveAnalysis = async (result: AnalysisResult) => {
    if (!isLiveMode || !user) {
      setDemoAnalyses((prev) => [{ ...result, id: makeDocId('an') }, ...prev]);
      return;
    }
    const id = makeDocId('an');
    try {
      await setDoc(doc(db, 'analyses', id), {
        ownerId: user.uid,
        inputText: result.inputText.slice(0, 1000),
        primaryEmotion: result.primaryEmotion,
        secondaryEmotion: result.secondaryEmotion,
        confidence: Math.min(1, Math.max(0, result.confidence)),
        ambiguityFlag: Boolean(result.ambiguityFlag),
        dialectRegion: result.detectedDialectRegion,
        domain: result.domain,
        scores: result.probabilityDistribution,
        linguisticExplanation: result.linguisticExplanation.slice(0, 2000),
        educationalResponse: result.educationalResponse.empatheticReply.slice(0, 2000),
        modelUsed: result.modelUsed.slice(0, 80),
        createdAt: serverTimestamp(),
      });
      setLiveAnalyses((prev) => [{ ...result, id }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `analyses/${id}`);
    }
  };

  const handleAddPhrase = async (
    input: ParsedPhraseInput & { status: PhraseStatus; batchId: string }
  ) => {
    const id = makeDocId('ph');
    if (!isLiveMode || !user) {
      setDemoCorpus((prev) => [
        {
          id,
          ownerId: 'demo',
          ...input,
          reviewerId: '',
          reviewerEmotion: 'none',
        },
        ...prev,
      ]);
      return;
    }
    try {
      await setDoc(doc(db, 'corpus', id), {
        ownerId: user.uid,
        text: input.text.slice(0, 1000),
        primaryEmotion: input.primaryEmotion,
        secondaryEmotion: input.secondaryEmotion,
        dialectRegion: input.dialectRegion,
        domain: input.domain,
        status: input.status,
        batchId: input.batchId,
        sourceNote: input.sourceNote.slice(0, 200),
        reviewerId: '',
        reviewerEmotion: 'none',
        linguisticNotes: input.linguisticNotes.slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLiveCorpus((prev) => [
        { id, ownerId: user.uid, ...input, reviewerId: '', reviewerEmotion: 'none' },
        ...prev,
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `corpus/${id}`);
    }
  };

  const handleAddAnalysisToCorpus = async (result: AnalysisResult) => {
    await handleAddPhrase({
      text: result.inputText,
      primaryEmotion: result.primaryEmotion,
      secondaryEmotion: result.secondaryEmotion,
      dialectRegion: result.detectedDialectRegion,
      domain: result.domain,
      sourceNote: 'من محلل الجمل التفاعلي',
      linguisticNotes: result.linguisticExplanation.slice(0, 480),
      status: 'pending',
      batchId: 'from-analyzer',
    });
  };

  const handleBulkImport = async (items: ParsedPhraseInput[], batchId: string) => {
    if (!isLiveMode || !user) {
      const staged: CorpusPhrase[] = items.map((item, idx) => ({
        id: `${batchId}-${idx}-${Date.now()}`,
        ownerId: 'demo',
        ...item,
        batchId,
        status: 'pending',
        reviewerId: '',
        reviewerEmotion: 'none',
      }));
      setDemoCorpus((prev) => [...staged, ...prev]);
      return;
    }

    // Chunk Firestore batch writes safely (max 400 per batch)
    const added: CorpusPhrase[] = [];
    for (let i = 0; i < items.length; i += 400) {
      const chunk = items.slice(i, i + 400);
      const batch = writeBatch(db);
      for (let j = 0; j < chunk.length; j += 1) {
        const item = chunk[j];
        const id = makeDocId(`imp${i + j}`);
        batch.set(doc(db, 'corpus', id), {
          ownerId: user.uid,
          text: item.text.slice(0, 1000),
          primaryEmotion: item.primaryEmotion,
          secondaryEmotion: item.secondaryEmotion,
          dialectRegion: item.dialectRegion,
          domain: item.domain,
          status: 'pending',
          batchId,
          sourceNote: item.sourceNote.slice(0, 200),
          reviewerId: '',
          reviewerEmotion: 'none',
          linguisticNotes: item.linguisticNotes.slice(0, 500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        added.push({
          id,
          ownerId: user.uid,
          ...item,
          batchId,
          status: 'pending',
          reviewerId: '',
          reviewerEmotion: 'none',
        });
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'corpus');
      }
    }
    setLiveCorpus((prev) => [...added, ...prev]);
  };

  const handleReviewPhrase = async (
    phraseId: string,
    payload: {
      reviewerEmotion: OptionalEmo6Class;
      status: PhraseStatus;
      linguisticNotes: string;
    }
  ) => {
    if (!isLiveMode || !user) {
      setDemoCorpus((prev) =>
        prev.map((p) =>
          p.id === phraseId
            ? { ...p, ...payload, reviewerId: 'demo-reviewer' }
            : p
        )
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'corpus', phraseId), {
        reviewerId: user.uid,
        reviewerEmotion: payload.reviewerEmotion,
        status: payload.status,
        linguisticNotes: payload.linguisticNotes,
        updatedAt: serverTimestamp(),
      });
      setLiveCorpus((prev) =>
        prev.map((p) =>
          p.id === phraseId ? { ...p, ...payload, reviewerId: user.uid } : p
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `corpus/${phraseId}`);
    }
  };

  const handleDeletePhrase = async (phraseId: string) => {
    if (!isLiveMode || !user) {
      setDemoCorpus((prev) => prev.filter((p) => p.id !== phraseId));
      return;
    }
    try {
      await deleteDoc(doc(db, 'corpus', phraseId));
      setLiveCorpus((prev) => prev.filter((p) => p.id !== phraseId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `corpus/${phraseId}`);
    }
  };

  const handleAddExperiment = async (
    exp: Omit<ModelExperiment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    const id = makeDocId('exp');
    if (!isLiveMode || !user) {
      setDemoExperiments((prev) => [{ id, ownerId: 'demo', ...exp }, ...prev]);
      return;
    }
    try {
      await setDoc(doc(db, 'experiments', id), {
        ownerId: user.uid,
        ...exp,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLiveExperiments((prev) => [{ id, ownerId: user.uid, ...exp }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `experiments/${id}`);
    }
  };

  const handleDeleteExperiment = async (id: string) => {
    if (!isLiveMode || !user) {
      setDemoExperiments((prev) => prev.filter((e) => e.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'experiments', id));
      setLiveExperiments((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `experiments/${id}`);
    }
  };

  const handleSaveReport = async (
    report: Omit<ResearchReport, 'id' | 'ownerId' | 'createdAt'>
  ) => {
    const id = makeDocId('rep');
    if (!isLiveMode || !user) {
      setDemoReports((prev) => [{ id, ownerId: 'demo', ...report }, ...prev]);
      return;
    }
    try {
      await setDoc(doc(db, 'reports', id), {
        ownerId: user.uid,
        ...report,
        createdAt: serverTimestamp(),
      });
      setLiveReports((prev) => [{ id, ownerId: user.uid, ...report }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
    }
  };

  const handleAddFeedback = async (item: {
    region: EnergyRegion;
    category: EnergyCategory;
    summary: string;
    primaryEmotion: Emo6Class;
    severity: FeedbackSeverity;
  }) => {
    const id = makeDocId('fb');
    if (!isLiveMode || !user) {
      setDemoFeedback((prev) => [
        { id, ownerId: 'demo', ...item, status: 'open' },
        ...prev,
      ]);
      return;
    }
    try {
      await setDoc(doc(db, 'energy_feedback', id), {
        ownerId: user.uid,
        ...item,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLiveFeedback((prev) => [
        { id, ownerId: user.uid, ...item, status: 'open' },
        ...prev,
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `energy_feedback/${id}`);
    }
  };

  const handleUpdateFeedbackStatus = async (id: string, status: FeedbackStatus) => {
    if (!isLiveMode || !user) {
      setDemoFeedback((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status } : f))
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'energy_feedback', id), {
        status,
        updatedAt: serverTimestamp(),
      });
      setLiveFeedback((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status } : f))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `energy_feedback/${id}`);
    }
  };

  const selectView = (view: ViewId) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-l border-slate-200 sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => selectView('overview')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            EMO-6 العراق
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectView(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500">المستوى التشغيلي</p>
            <p className="text-xs font-semibold text-slate-900">
              {LEVEL_META[level].badge}
            </p>
            <p className="text-xs text-slate-500 leading-snug">
              {isLiveMode ? 'مرتبط بقاعدة البيانات' : 'يعمل ببيانات تجريبية محلية'}
            </p>
          </div>
          {user && userProfile && (
            <div className="pt-3 border-t border-slate-100 text-xs space-y-0.5">
              <p className="font-medium text-slate-900 truncate">
                {userProfile.displayName}
              </p>
              <p className="text-slate-500">{ROLE_LABELS[userProfile.role]}</p>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[80vw] bg-white h-full flex flex-col border-l border-slate-200 z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold text-slate-900">EMO-6 العراق</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-500 cursor-pointer"
                aria-label="إغلاق القائمة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectView(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -mr-2 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="فتح القائمة"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                المنصة
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {VIEW_TITLES[activeView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Segmented Level Switcher */}
            <div
              role="group"
              aria-label="مستوى المنصة"
              className="hidden md:flex items-center gap-0.5 p-1 bg-slate-100 rounded-lg"
            >
              {(['demo', 'research', 'institutional'] as PlatformLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevel(lvl)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    level === lvl
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lvl === 'demo'
                    ? 'تجريبي'
                    : lvl === 'research'
                      ? 'بحثي فعلي'
                      : 'مؤسسي'}
                </button>
              ))}
            </div>

            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                خروج
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                تسجيل الدخول
              </button>
            )}
          </div>
        </header>

        {/* Prompt if user switches to Level 2/3 while signed out */}
        {level !== 'demo' && !user && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900 no-print">
            <span>
              تتصفح الآن {LEVEL_META[level].title} ببيانات تجريبية. لتفعيل الحفظ الدائم في
              قاعدة البيانات والصلاحيات المستقلة، يرجى تسجيل الدخول.
            </span>
            <button
              type="button"
              onClick={() => void handleSignIn()}
              className="font-semibold underline underline-offset-4 hover:text-amber-950 whitespace-nowrap cursor-pointer text-right"
            >
              تسجيل الدخول بحساب Google
            </button>
          </div>
        )}

        {authError && (
          <div className="bg-red-50 border-b border-red-200 px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between text-xs text-red-800 no-print">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError('')}
              className="text-red-700 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {dataLoading && isLiveMode ? (
            <div className="py-20 text-center text-sm text-slate-500">
              جاري تحميل بيانات المستوى البحثي من قاعدة البيانات...
            </div>
          ) : (
            <>
              {activeView === 'overview' && (
                <OverviewView
                  level={level}
                  onChangeLevel={setLevel}
                  onNavigate={selectView}
                  corpus={activeCorpus}
                  experiments={activeExperiments}
                  isSignedIn={Boolean(user)}
                  onRequestSignIn={() => void handleSignIn()}
                />
              )}
              {activeView === 'analyzer' && (
                <AnalyzerView
                  onSaveAnalysis={handleSaveAnalysis}
                  onAddToCorpus={handleAddAnalysisToCorpus}
                  savedAnalyses={activeAnalyses}
                  isSignedIn={Boolean(user)}
                  level={level}
                />
              )}
              {activeView === 'corpus' && (
                <CorpusView
                  phrases={activeCorpus}
                  level={level}
                  isSignedIn={Boolean(user)}
                  onAddPhrase={handleAddPhrase}
                  onBulkImport={handleBulkImport}
                  onReviewPhrase={handleReviewPhrase}
                  onDeletePhrase={handleDeletePhrase}
                />
              )}
              {activeView === 'experiments' && (
                <ExperimentsView
                  experiments={activeExperiments}
                  corpus={activeCorpus}
                  level={level}
                  onAddExperiment={handleAddExperiment}
                  onDeleteExperiment={handleDeleteExperiment}
                />
              )}
              {activeView === 'reports' && (
                <ReportsView
                  corpus={activeCorpus}
                  experiments={activeExperiments}
                  reports={activeReports}
                  level={level}
                  onSaveReport={handleSaveReport}
                />
              )}
              {activeView === 'institutional' && (
                <InstitutionalView
                  feedback={activeFeedback}
                  userProfile={userProfile}
                  onAddFeedback={handleAddFeedback}
                  onUpdateFeedbackStatus={handleUpdateFeedbackStatus}
                  isAdmin={isAdmin}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <Emo6Workspace />
    </ErrorBoundary>
  );
}