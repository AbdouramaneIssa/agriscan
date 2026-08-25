import { createContext, useContext, useEffect, useState, useCallback } from 'react'

/* ─────────────────────────────────────────────
   Langues disponibles
   ───────────────────────────────────────────── */
export const LANGUES = [
  { code: 'fr', nom: 'Français' },
  { code: 'en', nom: 'English' },
  { code: 'ar', nom: 'العربية' },
]

/* ─────────────────────────────────────────────
   Dictionnaire de traductions
   ───────────────────────────────────────────── */
const T = {
  fr: {
    nav: { accueil: 'Accueil', diagnostic: 'Diagnostic', assistant: 'Assistant IA', dashboard: 'Tableau de Bord', communaute: 'Communauté', cta: 'Diagnostiquer' },
    culture: { mais: 'Maïs', manioc: 'Manioc', maisDesc: 'Détection de 3 maladies foliaires majeures du maïs.', maniocDesc: 'Détection de 4 maladies majeures du manioc (virales et bactérienne).' },
    footer: {
      tagline: 'Détection des maladies du maïs et du manioc par intelligence artificielle, au service des agriculteurs.',
      navigation: 'Navigation', avert: 'Avertissement',
      avertText: "AgriScan est un outil d'aide à la décision. Il ne remplace pas l'expertise d'un agronome ou d'un service de protection des végétaux. Respectez les doses homologuées pour tout traitement.",
      rights: 'Tous droits réservés', madeWith: "Fait avec ❤ pour l'agriculture africaine",
    },
    home: {
      badge: 'Diagnostic des cultures par IA — Maïs & Manioc',
      title1: 'Détectez les ', titleHi: 'maladies de vos plantes', title2: ' en quelques secondes',
      subtitle: "Prenez une photo d'une feuille de maïs ou de manioc et obtenez un diagnostic instantané, des conseils agronomiques adaptés et un assistant IA, gratuitement et sans inscription.",
      ctaDiag: 'Diagnostiquer une feuille', ctaChat: 'Parler à AgriBot',
      stat1: 'Cultures couvertes', stat1s: 'Maïs · Manioc', stat2: 'Maladies détectées', stat2s: '3 sur le maïs · 4 sur le manioc', stat3: 'Diagnostics réalisés', stat3s: 'Analyses effectuées à ce jour',
      culturesTitle: 'Deux cultures, un seul outil', culturesSub: 'AgriScan analyse les maladies foliaires du maïs et du manioc.', cultureBtn: 'Diagnostiquer',
      maladiesTitle: 'Maladies détectées', maladiesSub: 'Une couverture des principales maladies foliaires de chaque culture.',
      howTitle: 'Comment ça marche ?', howSub: 'Un processus simple en 5 étapes.',
      step1: 'Photo', step1d: 'Importez ou prenez une photo de la feuille',
      step2: 'Analyse IA', step2d: 'EfficientNet identifie la maladie en secondes',
      step3: 'Diagnostic', step3d: 'Maladie détectée avec niveau de confiance',
      step4: 'Conseils', step4d: 'Recommandations agronomiques concrètes',
      step5: 'Rapport', step5d: 'PDF envoyé par mail (facultatif)',
      adv1: 'Photo ou caméra', adv1d: 'Importez un fichier ou filmez directement avec la caméra du téléphone.',
      adv2: 'Filet de sécurité', adv2d: "L'IA rejette les images qui ne sont pas des feuilles valides ou peu fiables.",
      adv3: 'Rapport PDF', adv3d: 'Recevez un rapport complet par email avec des conseils personnalisés.',
      ctaFinalTitle: 'Prêt à protéger vos récoltes ?', ctaFinalSub: 'Lancez votre premier diagnostic dès maintenant, sans inscription.', ctaFinalBtn: 'Diagnostiquer une feuille',
    },
    diag: {
      title: "Diagnostic d'une feuille", subtitle: 'Choisissez la culture, fournissez une photo de feuille, et obtenez un diagnostic instantané.',
      dropTitle: 'Glissez une photo de feuille de', dropActive: 'Déposez la photo ici', dropOr: 'ou', browse: 'cliquez pour parcourir', formats: 'JPG, JPEG, PNG',
      or: 'OU', cameraBtn: 'Prendre une photo avec la caméra',
      emailTitle: 'Recevoir le rapport par email', emailOptional: '(facultatif)', emailDesc: "Renseignez votre email pour pouvoir recevoir un rapport PDF après l'analyse.",
      namePh: 'Votre nom (facultatif)', emailPh: 'votre.email@exemple.com',
      analyze: 'Analyser la feuille', analyzing: 'Analyse en cours...', loading: 'Vérification de la culture puis analyse...', loadingSub: 'Identification (IA) + classification + filet de sécurité...',
      note: "AgriScan est un outil d'aide à la décision. Pour tout traitement, respectez les doses homologuées et consultez un agronome.",
      camera: 'Caméra', file: 'Fichier',
    },
    result: {
      diagnostic: 'Diagnostic', agent: 'Agent', gravity: 'Gravité', confidence: 'Confiance du modèle',
      symptoms: 'Symptômes caractéristiques', reco: 'Recommandations agronomiques', distribution: 'Distribution des probabilités',
      chat: 'Demander à AgriBot', share: 'Partager', report: 'Envoyer le rapport PDF',
      rejectedTitle: 'Image rejetée', confidenceShort: 'Confiance',
      notSupported: 'Image non prise en charge', wrongCulture: 'Culture différente détectée', uncertain: 'Diagnostic incertain',
    },
    assistant: {
      title: 'AgriBot — Assistant Agricole IA', subtitle: 'Posez vos questions sur le maïs et le manioc, propulsé par Gemini.',
      faq: 'Questions fréquentes', contextTitle: 'Contexte du dernier diagnostic',
      contextOn: 'AgriBot tient compte de ce diagnostic.', contextOff: "Activez pour qu'AgriBot prenne ce diagnostic en compte.",
      headerName: 'AgriBot', poweredBy: 'Propulsé par Gemini Flash', reset: 'Réinitialiser',
      inputPh: 'Posez votre question agricole... (Entrée pour envoyer, Maj+Entrée pour une nouvelle ligne)',
      disclaimer: "AgriBot — Outil d'aide à la décision, ne remplace pas l'avis d'un agronome.",
      welcome: "Bonjour 👋 Je suis AgriBot, votre conseiller agricole spécialisé dans le maïs et le manioc. Posez-moi vos questions sur les maladies des plantes, la prévention ou les bonnes pratiques culturales !",
      error: '⚠️ Erreur de connexion au serveur. Vérifiez que le backend est en ligne.',
    },
    comm: {
      title: 'Communauté des agriculteurs', subtitle: "Échangez vos expériences, conseils et diagnostics avec d'autres cultivateurs.",
      header: 'Espace communautaire', messages: 'messages', empty1: "Aucun message pour l'instant", empty2: 'Soyez le premier à écrire !',
      loginPrompt: 'Connectez-vous pour participer à la discussion', namePh: 'Nom (si nouveau compte)', emailPh: 'Email', mdpPh: 'Mot de passe',
      loginBtn: 'Se connecter / Créer un compte', loggingIn: 'Connexion...', loginHint: 'Compte inexistant ? Il sera créé automatiquement. Vous restez connecté jusqu\'à déconnexion.',
      shareBanner: 'Vous avez un diagnostic récent à partager', share: 'Partager', inputPh: 'Écrivez votre message...',
      readNote: "Vous pouvez consulter les messages librement. La connexion n'est requise que pour publier.",
      checking: 'Vérification de la session...', attach: 'Joindre une image', attaching: 'Compression...',
    },
    dash: {
      title: 'Tableau de Bord', subtitle: 'Historique des diagnostics et statistiques globales.',
      total: 'Total diagnostics', totalSub: 'Toutes cultures confondues', malade: 'Taux de feuilles malades', maladeSub: 'cas détectés',
      today: "Aujourd'hui", freq: 'Maladie la plus fréquente', freqSub: 'détections',
      chartMaladie: 'Répartition des diagnostics par maladie', chartCulture: 'Par culture', noData: 'Aucune donnée pour l\'instant.',
      searchPh: 'Rechercher par agriculteur ou maladie...', filterAll: 'Toutes les cultures',
      thFarmer: 'Agriculteur', thCulture: 'Culture', thDate: 'Date', thDiag: 'Diagnostic', thActions: 'Actions',
      noResult: 'Aucun diagnostic trouvé', rejected: 'Rejetée', results: 'résultats', page: 'Page',
      detailTitle: 'Détail du diagnostic', farmer: 'Agriculteur', date: 'Date', culture: 'Culture', source: 'Source', diagnosis: 'Diagnostic',
      sendReport: 'Envoyer le rapport par mail', anonymous: 'Anonyme', loading: 'Chargement des données...', rejectedSafety: 'Image rejetée par le filet de sécurité.',
    },
    widget: {
      welcome: "Bonjour 👋 Je suis AgriBot, votre conseiller agricole. Je peux vous aider sur les maladies du maïs et du manioc, la prévention et les bonnes pratiques. Comment puis-je vous aider ?",
      headerName: 'AgriBot', headerSub: 'Conseiller agricole IA', inputPh: 'Posez votre question agricole...',
      contextOn: 'Contexte du dernier diagnostic activé', contextOff: 'Utiliser le contexte du dernier diagnostic',
    },
    pwa: { install: "Installer l'application", desc: "Accès rapide depuis votre écran d'accueil", later: 'Plus tard' },
  },

  en: {
    nav: { accueil: 'Home', diagnostic: 'Diagnosis', assistant: 'AI Assistant', dashboard: 'Dashboard', communaute: 'Community', cta: 'Diagnose' },
    culture: { mais: 'Maize', manioc: 'Cassava', maisDesc: 'Detection of 3 major maize leaf diseases.', maniocDesc: 'Detection of 4 major cassava diseases (viral and bacterial).' },
    footer: {
      tagline: 'AI-powered detection of maize and cassava diseases, serving farmers.',
      navigation: 'Navigation', avert: 'Disclaimer',
      avertText: 'AgriScan is a decision-support tool. It does not replace the expertise of an agronomist or a plant-protection service. Follow approved doses for any treatment.',
      rights: 'All rights reserved', madeWith: 'Made with ❤ for African agriculture',
    },
    home: {
      badge: 'AI Crop Diagnosis — Maize & Cassava',
      title1: 'Detect ', titleHi: 'diseases on your crops', title2: ' in seconds',
      subtitle: 'Take a photo of a maize or cassava leaf and get an instant diagnosis, tailored agronomic advice and an AI assistant — free and without sign-up.',
      ctaDiag: 'Diagnose a leaf', ctaChat: 'Chat with AgriBot',
      stat1: 'Crops covered', stat1s: 'Maize · Cassava', stat2: 'Diseases detected', stat2s: '3 on maize · 4 on cassava', stat3: 'Diagnoses performed', stat3s: 'Analyses done so far',
      culturesTitle: 'Two crops, one tool', culturesSub: 'AgriScan analyses the leaf diseases of maize and cassava.', cultureBtn: 'Diagnose',
      maladiesTitle: 'Detected diseases', maladiesSub: 'Coverage of the main leaf diseases of each crop.',
      howTitle: 'How does it work?', howSub: 'A simple 5-step process.',
      step1: 'Photo', step1d: 'Upload or take a photo of the leaf',
      step2: 'AI Analysis', step2d: 'EfficientNet identifies the disease in seconds',
      step3: 'Diagnosis', step3d: 'Disease detected with a confidence level',
      step4: 'Advice', step4d: 'Concrete agronomic recommendations',
      step5: 'Report', step5d: 'PDF sent by email (optional)',
      adv1: 'Photo or camera', adv1d: 'Upload a file or shoot directly with the phone camera.',
      adv2: 'Safety net', adv2d: 'The AI rejects images that are not valid leaves or are unreliable.',
      adv3: 'PDF report', adv3d: 'Receive a full report by email with personalised advice.',
      ctaFinalTitle: 'Ready to protect your harvest?', ctaFinalSub: 'Run your first diagnosis now, no sign-up required.', ctaFinalBtn: 'Diagnose a leaf',
    },
    diag: {
      title: 'Leaf diagnosis', subtitle: 'Pick the crop, provide a leaf photo, and get an instant diagnosis.',
      dropTitle: 'Drag a leaf photo of', dropActive: 'Drop the photo here', dropOr: 'or', browse: 'click to browse', formats: 'JPG, JPEG, PNG',
      or: 'OR', cameraBtn: 'Take a photo with the camera',
      emailTitle: 'Receive the report by email', emailOptional: '(optional)', emailDesc: 'Enter your email to receive a PDF report after the analysis.',
      namePh: 'Your name (optional)', emailPh: 'your.email@example.com',
      analyze: 'Analyse the leaf', analyzing: 'Analysing...', loading: 'Verifying the crop then analysing...', loadingSub: 'AI identification + classification + safety net...',
      note: 'AgriScan is a decision-support tool. For any treatment, follow approved doses and consult an agronomist.',
      camera: 'Camera', file: 'File',
    },
    result: {
      diagnostic: 'Diagnosis', agent: 'Agent', gravity: 'Severity', confidence: 'Model confidence',
      symptoms: 'Typical symptoms', reco: 'Agronomic recommendations', distribution: 'Probability distribution',
      chat: 'Ask AgriBot', share: 'Share', report: 'Send PDF report',
      rejectedTitle: 'Image rejected', confidenceShort: 'Confidence',
      notSupported: 'Image not supported', wrongCulture: 'Different crop detected', uncertain: 'Uncertain diagnosis',
    },
    assistant: {
      title: 'AgriBot — AI Farming Assistant', subtitle: 'Ask your questions about maize and cassava, powered by Gemini.',
      faq: 'Frequent questions', contextTitle: 'Context of the last diagnosis',
      contextOn: 'AgriBot takes this diagnosis into account.', contextOff: 'Enable so AgriBot takes this diagnosis into account.',
      headerName: 'AgriBot', poweredBy: 'Powered by Gemini Flash', reset: 'Reset',
      inputPh: 'Ask your farming question... (Enter to send, Shift+Enter for a new line)',
      disclaimer: 'AgriBot — A decision-support tool, not a substitute for an agronomist.',
      welcome: "Hello 👋 I'm AgriBot, your farming advisor specialised in maize and cassava. Ask me about plant diseases, prevention or good farming practices!",
      error: '⚠️ Server connection error. Make sure the backend is online.',
    },
    comm: {
      title: 'Farmers community', subtitle: 'Share your experiences, tips and diagnoses with other growers.',
      header: 'Community space', messages: 'messages', empty1: 'No messages yet', empty2: 'Be the first to write!',
      loginPrompt: 'Sign in to join the discussion', namePh: 'Name (if new account)', emailPh: 'Email', mdpPh: 'Password',
      loginBtn: 'Sign in / Create account', loggingIn: 'Signing in...', loginHint: 'No account? It will be created automatically. You stay signed in until you log out.',
      shareBanner: 'You have a recent diagnosis to share', share: 'Share', inputPh: 'Write your message...',
      readNote: 'You can read messages freely. Sign-in is only required to post.',
      checking: 'Checking session...', attach: 'Attach an image', attaching: 'Compressing...',
    },
    dash: {
      title: 'Dashboard', subtitle: 'Diagnosis history and global statistics.',
      total: 'Total diagnoses', totalSub: 'All crops combined', malade: 'Diseased leaf rate', maladeSub: 'cases detected',
      today: 'Today', freq: 'Most frequent disease', freqSub: 'detections',
      chartMaladie: 'Diagnoses by disease', chartCulture: 'By crop', noData: 'No data yet.',
      searchPh: 'Search by farmer or disease...', filterAll: 'All crops',
      thFarmer: 'Farmer', thCulture: 'Crop', thDate: 'Date', thDiag: 'Diagnosis', thActions: 'Actions',
      noResult: 'No diagnosis found', rejected: 'Rejected', results: 'results', page: 'Page',
      detailTitle: 'Diagnosis detail', farmer: 'Farmer', date: 'Date', culture: 'Crop', source: 'Source', diagnosis: 'Diagnosis',
      sendReport: 'Send report by email', anonymous: 'Anonymous', loading: 'Loading data...', rejectedSafety: 'Image rejected by the safety net.',
    },
    widget: {
      welcome: "Hello 👋 I'm AgriBot, your farming advisor. I can help with maize and cassava diseases, prevention and good practices. How can I help?",
      headerName: 'AgriBot', headerSub: 'AI farming advisor', inputPh: 'Ask your farming question...',
      contextOn: 'Last diagnosis context enabled', contextOff: 'Use the last diagnosis context',
    },
    pwa: { install: 'Install the app', desc: 'Quick access from your home screen', later: 'Later' },
  },

  ar: {
    nav: { accueil: 'الرئيسية', diagnostic: 'التشخيص', assistant: 'المساعد الذكي', dashboard: 'لوحة التحكم', communaute: 'المجتمع', cta: 'شخِّص' },
    culture: { mais: 'الذرة', manioc: 'المنيهوت', maisDesc: 'كشف 3 أمراض ورقية رئيسية للذرة.', maniocDesc: 'كشف 4 أمراض رئيسية للمنيهوت (فيروسية وبكتيرية).' },
    footer: {
      tagline: 'كشف أمراض الذرة والمنيهوت بالذكاء الاصطناعي، في خدمة المزارعين.',
      navigation: 'التنقّل', avert: 'تنويه',
      avertText: 'AgriScan أداة لدعم القرار. لا تُغني عن خبرة مهندس زراعي أو جهة وقاية النباتات. التزم بالجرعات المعتمدة لأي معالجة.',
      rights: 'جميع الحقوق محفوظة', madeWith: 'صُنع بحب ❤ للزراعة الإفريقية',
    },
    home: {
      badge: 'تشخيص المحاصيل بالذكاء الاصطناعي — الذرة والمنيهوت',
      title1: 'اكتشف ', titleHi: 'أمراض محاصيلك', title2: ' في ثوانٍ',
      subtitle: 'التقط صورة لورقة ذرة أو منيهوت واحصل على تشخيص فوري ونصائح زراعية مناسبة ومساعد ذكي، مجانًا ودون تسجيل.',
      ctaDiag: 'شخِّص ورقة', ctaChat: 'تحدّث مع AgriBot',
      stat1: 'المحاصيل المغطاة', stat1s: 'الذرة · المنيهوت', stat2: 'الأمراض المكتشفة', stat2s: '3 للذرة · 4 للمنيهوت', stat3: 'عدد التشخيصات', stat3s: 'التحاليل المنجزة حتى الآن',
      culturesTitle: 'محصولان، أداة واحدة', culturesSub: 'يحلل AgriScan الأمراض الورقية للذرة والمنيهوت.', cultureBtn: 'شخِّص',
      maladiesTitle: 'الأمراض المكتشفة', maladiesSub: 'تغطية لأهم الأمراض الورقية لكل محصول.',
      howTitle: 'كيف يعمل؟', howSub: 'عملية بسيطة من 5 خطوات.',
      step1: 'صورة', step1d: 'ارفع أو التقط صورة للورقة',
      step2: 'تحليل ذكي', step2d: 'يحدّد EfficientNet المرض في ثوانٍ',
      step3: 'تشخيص', step3d: 'كشف المرض مع نسبة ثقة',
      step4: 'نصائح', step4d: 'توصيات زراعية عملية',
      step5: 'تقرير', step5d: 'ملف PDF يُرسل بالبريد (اختياري)',
      adv1: 'صورة أو كاميرا', adv1d: 'ارفع ملفًا أو صوّر مباشرة بكاميرا الهاتف.',
      adv2: 'شبكة أمان', adv2d: 'يرفض الذكاء الاصطناعي الصور غير الصالحة أو غير الموثوقة.',
      adv3: 'تقرير PDF', adv3d: 'استلم تقريرًا كاملًا بالبريد مع نصائح مخصّصة.',
      ctaFinalTitle: 'جاهز لحماية محصولك؟', ctaFinalSub: 'ابدأ أول تشخيص الآن، دون تسجيل.', ctaFinalBtn: 'شخِّص ورقة',
    },
    diag: {
      title: 'تشخيص ورقة', subtitle: 'اختر المحصول، وفّر صورة للورقة، واحصل على تشخيص فوري.',
      dropTitle: 'اسحب صورة ورقة', dropActive: 'أفلت الصورة هنا', dropOr: 'أو', browse: 'انقر للتصفح', formats: 'JPG، JPEG، PNG',
      or: 'أو', cameraBtn: 'التقط صورة بالكاميرا',
      emailTitle: 'استلام التقرير بالبريد', emailOptional: '(اختياري)', emailDesc: 'أدخل بريدك لاستلام تقرير PDF بعد التحليل.',
      namePh: 'اسمك (اختياري)', emailPh: 'your.email@example.com',
      analyze: 'حلّل الورقة', analyzing: 'جارٍ التحليل...', loading: 'التحقق من المحصول ثم التحليل...', loadingSub: 'تعرّف بالذكاء الاصطناعي + تصنيف + شبكة أمان...',
      note: 'AgriScan أداة لدعم القرار. لأي معالجة التزم بالجرعات المعتمدة واستشر مهندسًا زراعيًا.',
      camera: 'كاميرا', file: 'ملف',
    },
    result: {
      diagnostic: 'تشخيص', agent: 'المُسبِّب', gravity: 'الخطورة', confidence: 'ثقة النموذج',
      symptoms: 'الأعراض المميّزة', reco: 'التوصيات الزراعية', distribution: 'توزيع الاحتمالات',
      chat: 'اسأل AgriBot', share: 'مشاركة', report: 'إرسال تقرير PDF',
      rejectedTitle: 'رُفضت الصورة', confidenceShort: 'الثقة',
      notSupported: 'صورة غير مدعومة', wrongCulture: 'تم اكتشاف محصول مختلف', uncertain: 'تشخيص غير مؤكد',
    },
    assistant: {
      title: 'AgriBot — مساعد زراعي ذكي', subtitle: 'اطرح أسئلتك حول الذرة والمنيهوت، مدعوم بـ Gemini.',
      faq: 'أسئلة شائعة', contextTitle: 'سياق آخر تشخيص',
      contextOn: 'يأخذ AgriBot هذا التشخيص بعين الاعتبار.', contextOff: 'فعّل ليأخذ AgriBot هذا التشخيص بالحسبان.',
      headerName: 'AgriBot', poweredBy: 'مدعوم بـ Gemini Flash', reset: 'إعادة تعيين',
      inputPh: 'اطرح سؤالك الزراعي... (Enter للإرسال، Shift+Enter لسطر جديد)',
      disclaimer: 'AgriBot — أداة لدعم القرار، لا تُغني عن رأي مهندس زراعي.',
      welcome: 'مرحبًا 👋 أنا AgriBot، مستشارك الزراعي المختص في الذرة والمنيهوت. اسألني عن أمراض النبات أو الوقاية أو الممارسات الجيدة!',
      error: '⚠️ خطأ في الاتصال بالخادم. تأكد من أن الخادم يعمل.',
    },
    comm: {
      title: 'مجتمع المزارعين', subtitle: 'شارك تجاربك ونصائحك وتشخيصاتك مع مزارعين آخرين.',
      header: 'فضاء المجتمع', messages: 'رسائل', empty1: 'لا رسائل بعد', empty2: 'كن أول من يكتب!',
      loginPrompt: 'سجّل الدخول للمشاركة في النقاش', namePh: 'الاسم (لحساب جديد)', emailPh: 'البريد الإلكتروني', mdpPh: 'كلمة المرور',
      loginBtn: 'تسجيل الدخول / إنشاء حساب', loggingIn: 'جارٍ الدخول...', loginHint: 'لا حساب؟ سيُنشأ تلقائيًا. تبقى مسجلاً حتى تسجّل الخروج.',
      shareBanner: 'لديك تشخيص حديث لمشاركته', share: 'مشاركة', inputPh: 'اكتب رسالتك...',
      readNote: 'يمكنك قراءة الرسائل بحرية. تسجيل الدخول مطلوب فقط للنشر.',
      checking: 'جارٍ التحقق من الجلسة...', attach: 'إرفاق صورة', attaching: 'جارٍ الضغط...',
    },
    dash: {
      title: 'لوحة التحكم', subtitle: 'سجل التشخيصات والإحصاءات العامة.',
      total: 'إجمالي التشخيصات', totalSub: 'كل المحاصيل', malade: 'نسبة الأوراق المريضة', maladeSub: 'حالات مكتشفة',
      today: 'اليوم', freq: 'المرض الأكثر تكرارًا', freqSub: 'اكتشافات',
      chartMaladie: 'توزيع التشخيصات حسب المرض', chartCulture: 'حسب المحصول', noData: 'لا بيانات بعد.',
      searchPh: 'ابحث بالمزارع أو المرض...', filterAll: 'كل المحاصيل',
      thFarmer: 'المزارع', thCulture: 'المحصول', thDate: 'التاريخ', thDiag: 'التشخيص', thActions: 'إجراءات',
      noResult: 'لا يوجد تشخيص', rejected: 'مرفوضة', results: 'نتائج', page: 'صفحة',
      detailTitle: 'تفاصيل التشخيص', farmer: 'المزارع', date: 'التاريخ', culture: 'المحصول', source: 'المصدر', diagnosis: 'التشخيص',
      sendReport: 'إرسال التقرير بالبريد', anonymous: 'مجهول', loading: 'جارٍ تحميل البيانات...', rejectedSafety: 'رُفضت الصورة بواسطة شبكة الأمان.',
    },
    widget: {
      welcome: 'مرحبًا 👋 أنا AgriBot، مستشارك الزراعي. أساعدك في أمراض الذرة والمنيهوت والوقاية والممارسات الجيدة. كيف أساعدك؟',
      headerName: 'AgriBot', headerSub: 'مستشار زراعي ذكي', inputPh: 'اطرح سؤالك الزراعي...',
      contextOn: 'تم تفعيل سياق آخر تشخيص', contextOff: 'استخدم سياق آخر تشخيص',
    },
    pwa: { install: 'ثبّت التطبيق', desc: 'وصول سريع من شاشتك الرئيسية', later: 'لاحقًا' },
  },
}

/* ─────────────────────────────────────────────
   Contexte + hook
   ───────────────────────────────────────────── */
const LangContext = createContext(null)

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try { return localStorage.getItem('agriscan_lang') || 'fr' } catch { return 'fr' }
  })

  // On change uniquement le texte : la mise en page reste en LTR même en arabe.
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = 'ltr'
    try { localStorage.setItem('agriscan_lang', lang) } catch {}
  }, [lang])

  const setLang = useCallback((code) => setLangState(code), [])

  const t = useCallback((path) => {
    const parts = path.split('.')
    let node = T[lang]
    for (const p of parts) node = node?.[p]
    if (node == null) {
      let fb = T.fr
      for (const p of parts) fb = fb?.[p]
      return fb ?? path
    }
    return node
  }, [lang])

  return (
    <LangContext.Provider value={{ lang, setLang, t, dir: 'ltr' }}>
      {children}
    </LangContext.Provider>
  )
}

export function useLang() {
  const ctx = useContext(LangContext)
  if (!ctx) throw new Error('useLang doit être utilisé dans <LanguageProvider>')
  return ctx
}
