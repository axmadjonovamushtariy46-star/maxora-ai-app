import type { ApiErrorCode, Language } from '../types';

export interface TranslationSet {
  appName: string;
  newChat: string;
  searchChats: string;
  noConversations: string;
  noSearchResults: string;
  recentChats: string;
  rename: string;
  delete: string;
  save: string;
  cancel: string;
  confirmDeleteTitle: string;
  confirmDeleteDescription: string;
  confirmDeleteAction: string;
  signIn: string;
  signOut: string;
  profile: string;
  guestModeTitle: string;
  guestModeHint: string;
  welcomeHeading: string;
  welcomeSubheading: string;
  starterPrompts: Array<{ title: string; prompt: string }>;
  inputPlaceholder: string;
  inputHint: string;
  send: string;
  stop: string;
  thinking: string;
  copyMessage: string;
  copyCode: string;
  copied: string;
  retry: string;
  jumpToBottom: string;
  openMenu: string;
  closeMenu: string;
  you: string;
  aiUnavailableBanner: string;
  disclaimer: string;
  characterLimitWarning: string;
  conversationLimitError: string;
  renameTitleLabel: string;
  renamePlaceholder: string;
  // Auth modal
  authModalTitle: string;
  authModalSubtitle: string;
  continueWithGoogle: string;
  signingIn: string;
  authPrivacyNote: string;
  authErrorPopupClosed: string;
  authErrorPopupBlocked: string;
  authErrorNetwork: string;
  authErrorUnauthorizedDomain: string;
  authErrorGeneric: string;
  // Profile modal
  profileTitle: string;
  displayNameLabel: string;
  displayNamePlaceholder: string;
  emailLabel: string;
  languageLabel: string;
  memberSinceLabel: string;
  savedChatsLabel: string;
  profileSaved: string;
  profileSaveError: string;
  saving: string;
  // Sync errors
  historyLoadError: string;
  historySaveError: string;
  historyRenameError: string;
  historyDeleteError: string;
  messagesLoadError: string;
  // Loading / boundary
  loadingAccount: string;
  loadingMessages: string;
  errorBoundaryTitle: string;
  errorBoundaryDescription: string;
  reloadPage: string;
  // API errors
  errors: Record<ApiErrorCode, string>;
}

export const translations: Record<Language, TranslationSet> = {
  uz: {
    appName: 'MAXORA AI',
    newChat: 'Yangi suhbat',
    searchChats: 'Suhbatlarni qidirish...',
    noConversations: 'Hali saqlangan suhbatlar yo‘q.',
    noSearchResults: 'Mos suhbat topilmadi.',
    recentChats: 'So‘nggi suhbatlar',
    rename: 'Nomini o‘zgartirish',
    delete: 'O‘chirish',
    save: 'Saqlash',
    cancel: 'Bekor qilish',
    confirmDeleteTitle: 'Suhbatni o‘chirish',
    confirmDeleteDescription:
      'Ushbu suhbat va undagi barcha xabarlar butunlay o‘chiriladi. Bu amalni qaytarib bo‘lmaydi.',
    confirmDeleteAction: 'Ha, o‘chirish',
    signIn: 'Kirish',
    signOut: 'Chiqish',
    profile: 'Profil',
    guestModeTitle: 'Mehmon rejimi',
    guestModeHint:
      'Suhbatlaringizni saqlash va barcha qurilmalarda ko‘rish uchun hisobingizga kiring.',
    welcomeHeading: 'Bugun sizga qanday yordam bera olaman?',
    welcomeSubheading:
      'Savol bering, kod yozing, matn tahlil qiling yoki g‘oyalarni muhokama qiling.',
    starterPrompts: [
      {
        title: 'Dasturlash bo‘yicha yordam',
        prompt: 'TypeScript va React yordamida tezkor forma tekshiruvini qanday tuzish mumkin? Qisqa misol bering.',
      },
      {
        title: 'Matnni tahrirlash',
        prompt: 'Yangi texnologik mahsulot taqdimoti uchun professional o‘zbek tilida qisqa kirish matnini yozib bering.',
      },
      {
        title: 'Reja tuzish',
        prompt: 'Ingliz tilini 3 oy ichida amaliy darajaga olib chiqish uchun haftalik o‘quv rejasini tuzing.',
      },
      {
        title: 'Murakkab mavzuni tushuntirish',
        prompt: 'Sun’iy intellektdagi kontekst oynasi nima ekanligini sodda misol bilan tushuntirib bering.',
      },
    ],
    inputPlaceholder: 'MAXORA AI ga xabar yozing...',
    inputHint: 'Enter — yuborish · Shift+Enter — yangi qator',
    send: 'Yuborish',
    stop: 'To‘xtatish',
    thinking: 'Javob tayyorlanmoqda...',
    copyMessage: 'Nusxalash',
    copyCode: 'Kodni nusxalash',
    copied: 'Nusxalandi',
    retry: 'Qayta urinish',
    jumpToBottom: 'Pastga tushish',
    openMenu: 'Menyuni ochish',
    closeMenu: 'Menyuni yopish',
    you: 'Siz',
    aiUnavailableBanner:
      'Serverda GEMINI_API_KEY sozlanmaganligi sababli AI javoblari hozircha mavjud emas.',
    disclaimer: 'MAXORA AI xato qilishi mumkin. Muhim ma’lumotlarni tekshiring.',
    characterLimitWarning: 'Xabar uzunligi chegaraga yaqinlashdi',
    conversationLimitError: 'Xabar bo‘sh bo‘lmasligi va 8 000 belgidan oshmasligi kerak.',
    renameTitleLabel: 'Yangi nom',
    renamePlaceholder: 'Suhbat nomini kiriting',
    authModalTitle: 'MAXORA AI hisobiga kirish',
    authModalSubtitle:
      'Google hisobingiz orqali xavfsiz ro‘yxatdan o‘ting yoki kiring. Suhbatlaringiz faqat sizga ko‘rinadi.',
    continueWithGoogle: 'Google bilan davom etish',
    signingIn: 'Kirilmoqda...',
    authPrivacyNote:
      'Kirishsiz ham chatdan foydalanishingiz mumkin, ammo tarix faqat hisobga kirgan foydalanuvchilar uchun saqlanadi.',
    authErrorPopupClosed: 'Kirish oynasi yopildi. Qayta urinib ko‘ring.',
    authErrorPopupBlocked:
      'Brauzer kirish oynasini blokladi. Qalqib chiquvchi oynalarga ruxsat bering.',
    authErrorNetwork: 'Tarmoq xatosi yuz berdi. Internet ulanishini tekshiring.',
    authErrorUnauthorizedDomain:
      'Ushbu domen Firebase Authentication sozlamalarida ruxsat etilmagan.',
    authErrorGeneric: 'Kirishda xatolik yuz berdi. Birozdan so‘ng qayta urinib ko‘ring.',
    profileTitle: 'Foydalanuvchi profili',
    displayNameLabel: 'Ism',
    displayNamePlaceholder: 'Ismingizni kiriting',
    emailLabel: 'Elektron pochta',
    languageLabel: 'Interfeys va AI tili',
    memberSinceLabel: 'A’zo bo‘lgan sana',
    savedChatsLabel: 'Saqlangan suhbatlar',
    profileSaved: 'Profil ma’lumotlari saqlandi.',
    profileSaveError: 'Profilni saqlab bo‘lmadi. Qayta urinib ko‘ring.',
    saving: 'Saqlanmoqda...',
    historyLoadError: 'Suhbatlar tarixini yuklab bo‘lmadi.',
    historySaveError: 'Suhbatni bulutga saqlashda xatolik yuz berdi.',
    historyRenameError: 'Suhbat nomini o‘zgartirib bo‘lmadi.',
    historyDeleteError: 'Suhbatni o‘chirib bo‘lmadi.',
    messagesLoadError: 'Ushbu suhbat xabarlarini yuklab bo‘lmadi.',
    loadingAccount: 'Hisob yuklanmoqda...',
    loadingMessages: 'Xabarlar yuklanmoqda...',
    errorBoundaryTitle: 'Kutilmagan xatolik yuz berdi',
    errorBoundaryDescription:
      'Ilova ishini tiklash uchun sahifani qayta yuklang. Muammo davom etsa, birozdan so‘ng urinib ko‘ring.',
    reloadPage: 'Sahifani qayta yuklash',
    errors: {
      API_KEY_MISSING:
        'Serverda Gemini API kaliti (GEMINI_API_KEY) sozlanmagan. Administrator sozlamalarni tekshirishi kerak.',
      API_KEY_INVALID:
        'Serverdagi Gemini API kaliti yaroqsiz. Iltimos, sozlamalarni tekshiring.',
      PERMISSION_DENIED:
        'AI modeliga murojaat qilish rad etildi. API ruxsatlarini tekshiring.',
      RATE_LIMITED:
        'Juda ko‘p so‘rov yuborildi. Iltimos, bir necha soniya kutib qayta urinib ko‘ring.',
      QUOTA_EXCEEDED:
        'AI xizmati kvotasi yoki vaqtinchalik chegarasi tugadi. Keyinroq qayta urinib ko‘ring.',
      INVALID_REQUEST: 'So‘rov noto‘g‘ri shakllantirilgan yoki juda uzun.',
      PAYLOAD_TOO_LARGE: 'Suhbat hajmi juda katta. Yangi suhbat boshlang.',
      TIMEOUT: 'AI xizmati belgilangan vaqtda javob bermadi. Qayta urinib ko‘ring.',
      EMPTY_RESPONSE: 'AI bo‘sh javob qaytardi. Iltimos, qayta urinib ko‘ring.',
      NETWORK_ERROR: 'Server bilan bog‘lanib bo‘lmadi. Internet ulanishini tekshiring.',
      UPSTREAM_ERROR: 'AI xizmatiga ulanishda xatolik yuz berdi. Qayta urinib ko‘ring.',
    },
  },
  en: {
    appName: 'MAXORA AI',
    newChat: 'New chat',
    searchChats: 'Search conversations...',
    noConversations: 'No saved conversations yet.',
    noSearchResults: 'No matching conversations.',
    recentChats: 'Recent chats',
    rename: 'Rename',
    delete: 'Delete',
    save: 'Save',
    cancel: 'Cancel',
    confirmDeleteTitle: 'Delete conversation',
    confirmDeleteDescription:
      'This conversation and all of its messages will be permanently deleted. This action cannot be undone.',
    confirmDeleteAction: 'Delete chat',
    signIn: 'Sign in',
    signOut: 'Sign out',
    profile: 'Profile',
    guestModeTitle: 'Guest session',
    guestModeHint:
      'Sign in to save your conversation history privately and access it across devices.',
    welcomeHeading: 'How can I help you today?',
    welcomeSubheading:
      'Ask a question, write code, analyze text, or explore ideas with MAXORA AI.',
    starterPrompts: [
      {
        title: 'Engineering help',
        prompt: 'How should I structure clean form validation in React and TypeScript? Show a concise example.',
      },
      {
        title: 'Clear writing',
        prompt: 'Write a crisp, professional product launch announcement email for a new software tool.',
      },
      {
        title: 'Structured planning',
        prompt: 'Create a practical 4-week study plan to strengthen backend API security skills.',
      },
      {
        title: 'Explain simply',
        prompt: 'Explain how context windows work in modern language models using a clear everyday analogy.',
      },
    ],
    inputPlaceholder: 'Message MAXORA AI...',
    inputHint: 'Enter to send · Shift+Enter for new line',
    send: 'Send',
    stop: 'Stop',
    thinking: 'Generating response...',
    copyMessage: 'Copy',
    copyCode: 'Copy code',
    copied: 'Copied',
    retry: 'Retry',
    jumpToBottom: 'Jump to latest',
    openMenu: 'Open sidebar',
    closeMenu: 'Close sidebar',
    you: 'You',
    aiUnavailableBanner:
      'AI responses are currently unavailable because GEMINI_API_KEY is not configured on the server.',
    disclaimer: 'MAXORA AI can make mistakes. Verify important information.',
    characterLimitWarning: 'Approaching message length limit',
    conversationLimitError: 'Messages must be between 1 and 8,000 characters.',
    renameTitleLabel: 'Conversation name',
    renamePlaceholder: 'Enter a title',
    authModalTitle: 'Sign in to MAXORA AI',
    authModalSubtitle:
      'Sign up or sign in securely with your Google account. Your conversations stay strictly private.',
    continueWithGoogle: 'Continue with Google',
    signingIn: 'Signing in...',
    authPrivacyNote:
      'Public visitors can chat immediately. Cloud conversation history is saved only for signed-in accounts.',
    authErrorPopupClosed: 'Sign-in window was closed before completing. Please try again.',
    authErrorPopupBlocked:
      'Your browser blocked the sign-in popup. Please allow popups and try again.',
    authErrorNetwork: 'Network error during sign-in. Check your connection and try again.',
    authErrorUnauthorizedDomain:
      'This domain is not authorized in Firebase Authentication settings.',
    authErrorGeneric: 'Sign-in failed. Please try again in a moment.',
    profileTitle: 'User profile',
    displayNameLabel: 'Display name',
    displayNamePlaceholder: 'Enter your name',
    emailLabel: 'Email address',
    languageLabel: 'Interface & AI language',
    memberSinceLabel: 'Member since',
    savedChatsLabel: 'Saved conversations',
    profileSaved: 'Profile updated.',
    profileSaveError: 'Could not save profile changes. Please try again.',
    saving: 'Saving...',
    historyLoadError: 'Could not load your conversation history.',
    historySaveError: 'Could not save this conversation to the cloud.',
    historyRenameError: 'Could not rename this conversation.',
    historyDeleteError: 'Could not delete this conversation.',
    messagesLoadError: 'Could not load messages for this conversation.',
    loadingAccount: 'Loading account...',
    loadingMessages: 'Loading messages...',
    errorBoundaryTitle: 'Something went wrong',
    errorBoundaryDescription:
      'Reload the page to restore MAXORA AI. If the issue persists, try again shortly.',
    reloadPage: 'Reload page',
    errors: {
      API_KEY_MISSING:
        'The server is missing its GEMINI_API_KEY configuration. Please contact the administrator.',
      API_KEY_INVALID:
        'The server Gemini API key appears invalid. Please verify server configuration.',
      PERMISSION_DENIED:
        'Upstream AI access was denied. Please check API permissions.',
      RATE_LIMITED:
        'Too many requests sent. Please wait a few seconds before trying again.',
      QUOTA_EXCEEDED:
        'AI service quota or rate limit has been reached. Please try again later.',
      INVALID_REQUEST: 'The request format was invalid or too long.',
      PAYLOAD_TOO_LARGE: 'This conversation is too large to send. Start a new chat.',
      TIMEOUT: 'The AI service timed out before replying. Please try again.',
      EMPTY_RESPONSE: 'The AI returned an empty response. Please retry.',
      NETWORK_ERROR: 'Could not reach the server. Check your internet connection.',
      UPSTREAM_ERROR: 'Unable to reach the AI service right now. Please try again.',
    },
  },
};
