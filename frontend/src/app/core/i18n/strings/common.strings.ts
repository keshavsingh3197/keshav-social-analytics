/** Shell, header, shared widgets. Each entry is [English, Hindi]. */
export const COMMON_STRINGS: Record<string, readonly [string, string]> = {
  // Page metadata
  'social.meta.title': ['SocialPulse | Keshav Social Analytics & Monetization Hub', 'SocialPulse | केशव सोशल एनालिटिक्स और कमाई हब'],
  'social.meta.description': [
    'Social media performance analytics, creator earnings and RPM calculator, algorithmic growth recommendations, and traffic funneling for YouTube, Instagram, and Facebook.',
    'YouTube, Instagram और Facebook के लिए सोशल मीडिया प्रदर्शन एनालिटिक्स, क्रिएटर कमाई व RPM कैलकुलेटर, एल्गोरिदम-आधारित ग्रोथ सुझाव और ट्रैफिक फ़नल।',
  ],

  // Navigation & brand (existing keys)
  'social.nav.dashboard': ['Dashboard', 'डैशबोर्ड'],
  'social.nav.outliers': ['Outliers & Growth', 'आउटलायर व ग्रोथ बेंचमार्क'],
  'social.nav.earnings': ['Earnings & RPM', 'कमाई व RPM'],
  'social.nav.advisor': ['Growth Advisor', 'ग्रोथ एडवाइज़र'],
  'social.nav.funnel': ['Traffic Funnel', 'ट्रैफिक फ़नल'],
  'social.nav.admin': ['Admin', 'एडमिन'],
  'social.nav.primary': ['Primary', 'मुख्य नेविगेशन'],
  'social.brand.sub': ['Creator & Social Intelligence', 'क्रिएटर एनालिटिक्स एवं ग्रोथ हब'],
  'social.brand.creatorAnalytics': ['{creator} Analytics', '{creator} एनालिटिक्स'],
  'social.brand.homeAria': ['SocialPulse home', 'SocialPulse होम'],
  'ecosystem.language.label': ['Language', 'भाषा'],

  // Header account controls
  'social.header.signIn': ['Sign in with SSO', 'SSO से साइन इन करें'],
  'social.header.signOut': ['Sign Out', 'साइन आउट'],
  'social.header.signOutTitle': ['Sign out from SSO', 'SSO से साइन आउट करें'],
  'social.header.userRole': ['User', 'उपयोगकर्ता'],

  // App shell / footer
  'social.app.skipToMain': ['Skip to main content', 'मुख्य सामग्री पर जाएं'],
  'social.app.footerTagline': [
    'Live channel intelligence, creator earnings estimates & traffic conversion analytics.',
    'लाइव चैनल इंटेलिजेंस, क्रिएटर कमाई के अनुमान और ट्रैफिक कन्वर्ज़न एनालिटिक्स।',
  ],
  'social.app.ecosystemSites': ['Ecosystem websites', 'इकोसिस्टम वेबसाइटें'],
  'social.common.opensNewTab': ['(opens in a new tab)', '(नए टैब में खुलता है)'],
  'social.common.dismiss': ['Dismiss', 'बंद करें'],
  'social.common.dismissMessage': ['Dismiss message', 'संदेश बंद करें'],

  // Ecosystem bar
  'social.ecosystem.label': ['Ecosystem:', 'इकोसिस्टम:'],
  'social.ecosystem.labelCreator': ['{creator} Ecosystem:', '{creator} इकोसिस्टम:'],
  'social.ecosystem.navAria': ['Ecosystem Navigation', 'इकोसिस्टम नेविगेशन'],

  // Global loader
  'social.loader.progressAria': ['Loading analytics data', 'एनालिटिक्स डेटा लोड हो रहा है'],
  'social.loader.wakingUp': ['Waking up SocialPulse backend & loading live metrics…', 'SocialPulse सर्वर शुरू हो रहा है और लाइव आंकड़े लोड हो रहे हैं…'],

  // Loading / error state widget
  'social.loading.default': ['Loading…', 'लोड हो रहा है…'],
  'social.loading.errorTitle': ['Something went wrong', 'कुछ गड़बड़ हो गई'],
  'social.loading.retry': ['Retry', 'फिर से कोशिश करें'],

  // Ad slot
  'social.ads.advertisement': ['Advertisement', 'विज्ञापन'],
  'social.ads.featured': ['Featured', 'विशेष'],
  'social.ads.learnMore': ['Learn More', 'और जानें'],

  // Platform names used in pickers
  'social.platform.all': ['All', 'सभी'],

  // YouTube OAuth callback
  'social.callback.working.title': ['Connecting your YouTube channel...', 'आपका YouTube चैनल जोड़ा जा रहा है...'],
  'social.callback.working.body': [
    'Exchanging secure OAuth tokens and syncing your channel analytics.',
    'सुरक्षित OAuth टोकन बदले जा रहे हैं और आपके चैनल का एनालिटिक्स सिंक हो रहा है।',
  ],
  'social.callback.auth.title': ['Sign in to finish linking YouTube', 'YouTube जोड़ना पूरा करने के लिए साइन इन करें'],
  'social.callback.auth.body': [
    'Your OAuth authorization returned cleanly, but your session is signed out. Sign in with SSO and restart YouTube Connect.',
    'OAuth अनुमति सफल रही, लेकिन आपका सत्र साइन आउट हो चुका है। SSO से साइन इन करें और YouTube कनेक्ट फिर से शुरू करें।',
  ],
  'social.callback.backToDashboard': ['Back to Dashboard', 'डैशबोर्ड पर वापस जाएं'],
  'social.callback.failed.title': ['YouTube Connection Failed', 'YouTube कनेक्शन विफल रहा'],
  'social.callback.returnToDashboard': ['Return to Dashboard', 'डैशबोर्ड पर लौटें'],
  'social.callback.connected': ['Connected {channel}', '{channel} जुड़ गया'],
  'social.callback.openDashboard': ['Open Dashboard Now', 'अभी डैशबोर्ड खोलें'],
  'social.callback.googleError': ['Google returned error: {error}', 'Google ने त्रुटि लौटाई: {error}'],
  'social.callback.missingCode': ['Missing authorization code or OAuth state parameter.', 'ऑथराइज़ेशन कोड या OAuth state पैरामीटर नहीं मिला।'],
  'social.callback.synced': ['Your YouTube metrics are synced to your private workspace.', 'आपके YouTube आंकड़े आपके निजी वर्कस्पेस में सिंक हो गए हैं।'],
  'social.callback.exchangeFailed': [
    'Unable to complete YouTube OAuth exchange. Please try again.',
    'YouTube OAuth प्रक्रिया पूरी नहीं हो सकी। कृपया फिर से कोशिश करें।',
  ],

  // Funnel redirect (/t/:slug)
  'social.redirect.title': ['Redirecting to Destination…', 'गंतव्य पर भेजा जा रहा है…'],
  'social.redirect.recording': ['Recording funnel visit for', 'इस फ़नल विज़िट को दर्ज किया जा रहा है:'],
  'social.redirect.notFound': ['Tracking Link Not Found', 'ट्रैकिंग लिंक नहीं मिला'],
  'social.redirect.back': ['Back to Traffic Funnels', 'ट्रैफिक फ़नल पर वापस जाएं'],
  'social.redirect.noSlug': ['No tracking slug specified.', 'कोई ट्रैकिंग स्लग नहीं दिया गया।'],
  'social.redirect.noDestination': ['Campaign destination is missing.', 'कैंपेन का गंतव्य उपलब्ध नहीं है।'],
  'social.redirect.inactive': ['This tracking slug does not exist or is inactive.', 'यह ट्रैकिंग स्लग मौजूद नहीं है या निष्क्रिय है।'],

  // Shared session error
  'social.common.session401': [
    'Session could not be verified by the API (HTTP 401). Sign out and back in via SSO, or check that Jwt__SigningKey on social-analytics-api matches admin-api.',
    'API आपके सत्र की पुष्टि नहीं कर सका (HTTP 401)। SSO से साइन आउट करके फिर से साइन इन करें, या जांचें कि social-analytics-api का Jwt__SigningKey, admin-api से मेल खाता है।',
  ],
};
