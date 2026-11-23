/**
 * Dynamic Content Translation Engine for GoOnStay
 * Translates dynamically loaded database records:
 * - Hotel names & descriptions
 * - Room types, names & descriptions
 * - Hotel amenities & room facilities
 * - Locations, cities, states, and addresses
 * 
 * Supports English ('en'), Hindi ('hi'), and Gujarati ('gu')
 * Features high-performance memory caching and fallback guarantees.
 */

// Memory Cache for fast O(1) lookups
const translationCache = new Map();

// Comprehensive dictionary for Hospitality, Hotel Names, Room Types, Amenities, Locations
export const dynamicLexicon = {
  hi: {
    // Top Hotel Chains & Hotel Proper Names
    'the grand royal palace': 'द ग्रैंड रॉयल पैलेस',
    'grand royal palace': 'ग्रैंड रॉयल पैलेस',
    'the taj mahal palace': 'द ताज महल पैलेस',
    'taj mahal palace': 'ताज महल पैलेस',
    'the leela palace': 'द लीला पैलेस',
    'leela palace': 'लीला पैलेस',
    'the oberoi': 'द ओबेरॉय',
    'oberoi grand': 'ओबेरॉय ग्रैंड',
    'itc grand chola': 'आईटीसी ग्रैंड चोल',
    'jw marriott': 'जेडब्लू मैरियट',
    'radisson blu': 'रेडिसन ब्लू',
    'hyatt regency': 'हयात रीजेंसी',
    'grand hyatt': 'ग्रैंड हयात',
    'novotel': 'नोवोटेल',
    'ibis': 'इबिस',
    'ginger': 'जिंजर',
    'lemon tree': 'लेमन ट्री',
    'lemon tree hotel': 'लेमन ट्री होटल',
    'fortune park': 'फॉर्च्यून पार्क',
    'the fern residency': 'द फर्न रेजीडेंसी',
    'pride hotel': 'प्राइड होटल',
    'sarovar portico': 'सरोवर पोर्टिको',
    'trident hotel': 'ट्राइडेंट होटल',
    'vivanta': 'विवांता',
    'clarks inn': 'क्लार्क्स इन',
    'comfort inn': 'कम्फर्ट इन',
    'country inn': 'कंट्री इन',
    'golden tulip': 'गोल्डन ट्यूलिप',
    'holiday inn': 'हॉलिडे इन',
    'ramada': 'रमाडा',
    'wyndham': 'विंधम',
    'marriott': 'मैरियट',
    'hilton': 'हिल्टन',
    'sheraton': 'शेरटन',
    'westin': 'वेस्टिन',
    'sofitel': 'सोफिटेल',
    'pullman': 'पुलमैन',
    'fairmont': 'फेयरमोंट',
    'kempinski': 'केम्पिंस्की',
    'shangri-la': 'शांगरी-ला',
    'four seasons': 'फोर सीजन्स',
    'st. regis': 'सेंट रेजिस',
    'ritz-carlton': 'रिट्ज-कार्लटन',
    'banyan tree': 'बनयान ट्री',
    'ananda in the himalayas': 'आनंद इन द हिमालयाज',
    'wildflower hall': 'वाइल्डफ्लावर हॉल',
    'rambagh palace': 'रामबाग पैलेस',
    'umaid bhawan palace': 'उम्मेद भवन पैलेस',
    'lake palace': 'लेक पैलेस',
    'shiv niwas palace': 'शिव निवास पैलेस',
    'fateh prakash palace': 'फतेह प्रकाश पैलेस',
    'heritage resort': 'हेरिटेज रिसॉर्ट',
    'royal orchid': 'रॉयल ऑर्किड',
    'sayaji': 'सयाजी',
    'lords inn': 'लॉर्ड्स इन',
    'lords eco inn': 'लॉर्ड्स इको इन',
    'regenta central': 'रेजेंटा सेंट्रल',
    'regenta resort': 'रेजेंटा रिसॉर्ट',

    // Generic Hotel Words & Types
    'hotel': 'होटल',
    'hotels': 'होटल',
    'resort': 'रिसॉर्ट',
    'resorts': 'रिसॉर्ट्स',
    'palace': 'पैलेस',
    'palaces': 'महल',
    'suites': 'सुइट्स',
    'suite': 'सुइट',
    'inn': 'इन',
    'lodge': 'लॉज',
    'villas': 'विला',
    'villa': 'विला',
    'cottage': 'कॉटेज',
    'cottages': 'कॉटेज',
    'homestay': 'होमस्टे',
    'guest house': 'गेस्ट हाउस',
    'manor': 'मैनर',
    'castle': 'कैसल',
    'haven': 'हेवन',
    'retreat': 'रिट्रीट',
    'oasis': 'ओएसिस',
    'sanctuary': 'सैंक्चुअरी',
    'residency': 'रेजीडेंसी',
    'park': 'पार्क',
    'gardens': 'गार्डन्स',
    'garden': 'गार्डन',
    'view': 'व्यू',
    'heights': 'हाइट्स',
    'towers': 'टावर्स',
    'tower': 'टावर',
    'plaza': 'प्लाज़ा',
    'club': 'क्लब',
    'grand': 'ग्रैंड',
    'royal': 'रॉयल',
    'classic': 'क्लासिक',
    'regency': 'रीजेंसी',
    'crown': 'क्राउन',
    'imperial': 'इंपीरियल',
    'regal': 'रीगल',
    'comfort': 'कम्फर्ट',
    'boutique': 'बुटीक',
    'heritage': 'हेरिटेज',
    'luxury': 'लक्ज़री',
    'premium': 'प्रीमियम',
    'deluxe': 'डीलक्स',
    'executive': 'एग्जीक्यूटिव',
    'presidential': 'प्रेसिडेंशियल',
    'standard': 'स्टैंडर्ड',
    'superior': 'सुपीरियर',
    'economy': 'इकोनॉमी',
    'budget': 'बजट',
    'express': 'एक्सप्रेस',
    'international': 'इंटरनेशनल',
    'continental': 'कॉन्टिनेंटल',

    // Room Types & Names
    'deluxe room': 'डीलक्स कमरा',
    'super deluxe room': 'सुपर डीलक्स कमरा',
    'executive room': 'एग्जीक्यूटिव कमरा',
    'standard room': 'स्टैंडर्ड कमरा',
    'superior room': 'सुपीरियर कमरा',
    'presidential suite': 'प्रेसिडेंशियल सुइट',
    'executive suite': 'एग्जीक्यूटिव सुइट',
    'deluxe suite': 'डीलक्स सुइट',
    'royal suite': 'रॉयल सुइट',
    'family suite': 'फैमिली सुइट',
    'family room': 'फैमिली कमरा',
    'ocean view room': 'समुद्र दृश्य कमरा',
    'ocean view suite': 'ओशन व्यू सुइट',
    'sea view room': 'सी व्यू कमरा',
    'sea view suite': 'सी व्यू सुइट',
    'city view room': 'सिटी व्यू कमरा',
    'city view suite': 'सिटी व्यू सुइट',
    'garden view room': 'गार्डन व्यू कमरा',
    'garden view villa': 'गार्डन व्यू विला',
    'pool view room': 'पूल व्यू कमरा',
    'poolside cottage': 'पूलसाइड कॉटेज',
    'lake view room': 'लेक व्यू कमरा',
    'mountain view room': 'माउंटेन व्यू कमरा',
    'valley view room': 'वैली व्यू कमरा',
    'single room': 'सिंगल कमरा',
    'double room': 'डबल कमरा',
    'twin room': 'ट्विन कमरा',
    'studio apartment': 'स्टूडियो अपार्टमेंट',
    'penthouse suite': 'पेंटहाउस सुइट',
    'luxury tent': 'लक्ज़री टेंट',
    'dormitory': 'डॉर्मिटरी',

    // Bed Types
    'king bed': 'किंग बेड',
    'king size bed': 'किंग साइज बेड',
    'queen bed': 'क्वीन बेड',
    'queen size bed': 'क्वीन साइज बेड',
    'double bed': 'डबल बेड',
    'single bed': 'सिंगल बेड',
    'twin beds': 'ट्विन बेड्स',
    'bunk bed': 'बंक बेड',
    'sofa bed': 'सोफा बेड',

    // Amenities & Facilities
    'free wifi': 'मुफ्त वाई-फाई',
    'free wi-fi': 'मुफ्त वाई-फाई',
    'wifi': 'वाई-फाई',
    'wi-fi': 'वाई-फाई',
    'high-speed wifi': 'हाई-स्पीड वाई-फाई',
    'swimming pool': 'स्विमिंग पूल',
    'infinity pool': 'इन्फिनिटी पूल',
    'private pool': 'प्राइवेट पूल',
    'spa': 'स्पा',
    'spa & wellness': 'स्पा एवं वेलनेस',
    'fitness center': 'फिटनेस सेंटर',
    'gym': 'जिम',
    'restaurant': 'रेस्टोरेंट',
    'multi-cuisine restaurant': 'मल्टी-कुजीन रेस्टोरेंट',
    'fine dining': 'फाइन डाइनिंग',
    'bar': 'बार',
    'lounge': 'लाउंज',
    'bar & lounge': 'बार एवं लाउंज',
    'room service': 'कमरा सेवा (Room Service)',
    '24/7 room service': '24/7 रूम सर्विस',
    'free breakfast': 'मुफ्त नाश्ता',
    'breakfast included': 'नाश्ता शामिल',
    'complimentary breakfast': 'मुफ्त नाश्ता',
    'buffet breakfast': 'बुफे नाश्ता',
    'air conditioning': 'एयर कंडीशनिंग (AC)',
    'ac': 'एसी',
    'central ac': 'सेंट्रल एसी',
    'parking': 'पार्किंग',
    'free parking': 'मुफ्त पार्किंग',
    'valet parking': 'वैले पार्किंग',
    'airport shuttle': 'हवाई अड्डा शटल',
    'airport transfer': 'एयरपोर्ट ट्रांसफर',
    '24/7 front desk': '24/7 फ्रंट डेस्क',
    'elevator': 'लिफ्ट (Elevator)',
    'lift': 'लिफ्ट',
    'laundry service': 'लॉन्ड्री सेवा',
    'dry cleaning': 'ड्राई क्लीनिंग',
    'power backup': 'पावर बैकअप',
    'cctv': 'सीसीटीवी निगरानी',
    'cctv security': 'सीसीटीवी सुरक्षा',
    'security': 'सुरक्षा गार्ड',
    'conference room': 'कॉन्फ्रेंस रूम',
    'banquet hall': 'बैंक्वेट हॉल',
    'business center': 'बिजनेस सेंटर',
    'balcony': 'बालकनी',
    'private balcony': 'प्राइवेट बालकनी',
    'terrace': 'टेरेस',
    'garden area': 'बगीचा क्षेत्र',
    'mini bar': 'मिनी बार',
    'electric kettle': 'इलेक्ट्रिक केतली',
    'tea/coffee maker': 'चाय/कॉफ़ी मेकर',
    'coffee maker': 'कॉफ़ी मेकर',
    'hot water': 'गर्म पानी (24/7)',
    'geyser': 'गीजर',
    'smart tv': 'स्मार्ट टीवी',
    'flat-screen tv': 'फ्लैट-स्क्रीन टीवी',
    'cable tv': 'केबल टीवी',
    'safe locker': 'सेफ लॉकर',
    'in-room safe': 'कमरे में सेफ',
    'bathtub': 'बाथटब',
    'soaking tub': 'सोकिंग टब',
    'shower': 'शॉवर',
    'rain shower': 'रेन शॉवर',
    'hair dryer': 'हेयर ड्रायर',
    'iron & board': 'इस्त्री एवं बोर्ड',
    'bathrobe': 'बाथरोब',
    'slippers': 'चप्पलें',
    'toiletries': 'प्रीमियम टॉयलेटरीज',
    'wheelchair accessible': 'व्हीलचेयर सुलभ',
    'doctor on call': 'ऑन-कॉल डॉक्टर',
    'daily housekeeping': 'दैनिक हाउसकीपिंग',
    'housekeeping': 'हाउसकीपिंग',
    'soundproof rooms': 'ध्वनिरोधी कमरे',
    'smoke detector': 'धुआं संसूचक',
    'fire extinguisher': 'अग्निशामक',
    'non-smoking': 'धूम्रपान निषेध',
    'smoking room': 'धूम्रपान कक्ष',
    'pet friendly': 'पालतू पशु अनुकूल',
    'kids play area': 'बच्चों का खेल क्षेत्र',
    'ev charging station': 'ईवी चार्जिंग स्टेशन',

    // Indian Cities & States
    'ahmedabad': 'अहमदाबाद',
    'mumbai': 'मुंबई',
    'delhi': 'दिल्ली',
    'new delhi': 'नई दिल्ली',
    'delhi ncr': 'दिल्ली एनसीआर',
    'bengaluru': 'बेंगलुरु',
    'bangalore': 'बैंगलोर',
    'hyderabad': 'हैदराबाद',
    'chennai': 'चेन्नई',
    'kolkata': 'कोलकाता',
    'pune': 'पुणे',
    'jaipur': 'जयपुर',
    'udaipur': 'उदयपुर',
    'goa': 'गोवा',
    'north goa': 'उत्तरी गोवा',
    'south goa': 'दक्षिणी गोवा',
    'surat': 'सूरत',
    'vadodara': 'वडोदरा',
    'baroda': 'बड़ौदा',
    'rajkot': 'राजकोट',
    'lucknow': 'लखनऊ',
    'kanpur': 'कानपुर',
    'nagpur': 'नागपुर',
    'indore': 'इंदौर',
    'bhopal': 'भोपाल',
    'varanasi': 'वाराणसी',
    'agra': 'आगरा',
    'amritsar': 'अमृतसर',
    'chandigarh': 'चंडीगढ़',
    'jodhpur': 'जोधपुर',
    'jaisalmer': 'जैसलमेर',
    'shimla': 'शिमला',
    'manali': 'मनाली',
    'dharamshala': 'धर्मशाला',
    'rishikesh': 'ऋषिकेश',
    'haridwar': 'हरिद्वार',
    'dehradun': 'देहरादून',
    'mussoorie': 'मसूरी',
    'nainital': 'नैनीताल',
    'munnar': 'मुन्नार',
    'kochi': 'कोच्चि',
    'cochin': 'कोचीन',
    'trivandrum': 'त्रिवेंद्रम',
    'thiruvananthapuram': 'तिरुवनंतपुरम',
    'alleppey': 'अलेप्पी',
    'alappuzha': 'अलप्पुझा',
    'ooty': 'ऊटी',
    'kodaikanal': 'कोडाइकनाल',
    'mysuru': 'मैसूरु',
    'mysore': 'मैसूर',
    'coorg': 'कूर्ग',
    'madurai': 'मदुरै',
    'coimbatore': 'कोयंबटूर',
    'visakhapatnam': 'विशाखापत्तनम',
    'vijayawada': 'विजयवाड़ा',
    'tirupati': 'तिरुपति',
    'bhubaneswar': 'भुवनेश्वर',
    'puri': 'पुरी',
    'patna': 'पटना',
    'ranchi': 'रांची',
    'raipur': 'रायपुर',
    'guwahati': 'गुवाहाटी',
    'shillong': 'शिलांग',
    'gangtok': 'गंगटोक',
    'darjeeling': 'दार्जिलिंग',
    'srinagar': 'श्रीनगर',
    'leh': 'लेह',
    'ladakh': 'लद्दाख',
    'jammu': 'जम्मू',
    'noida': 'नोएडा',
    'greater noida': 'ग्रेटर नोएडा',
    'gurugram': 'गुरुग्राम',
    'gurgaon': 'गुड़गांव',
    'faridabad': 'फरीदाबाद',
    'ghaziabad': 'गाजियाबाद',
    'india': 'भारत',
    'gujarat': 'गुजरात',
    'maharashtra': 'महाराष्ट्र',
    'rajasthan': 'राजस्थान',
    'karnataka': 'कर्नाटक',
    'tamil nadu': 'तमिलनाडु',
    'kerala': 'केरल',
    'uttar pradesh': 'उत्तर प्रदेश',
    'madhya pradesh': 'मध्य प्रदेश',
    'himachal pradesh': 'हिमाचल प्रदेश',
    'uttarakhand': 'उत्तराखंड',
    'punjab': 'पंजाब',
    'haryana': 'हरियाणा',
    'west bengal': 'पश्चिम बंगाल',
    'bihar': 'बिहार',
    'odisha': 'ओडिशा',
    'assam': 'असम',
    'telangana': 'तेलंगाना',
    'andhra pradesh': 'आंध्र प्रदेश',
    'jammu and kashmir': 'जम्मू और कश्मीर',

    // Common Descriptions & Location Features
    'luxury hospitality with world-class amenities and verified booking guarantees.':
      'विश्व स्तरीय सुविधाओं और सत्यापित बुकिंग गारंटी के साथ शानदार आतिथ्य।',
    'experience world-class hospitality, fine dining, and prime city locations.':
      'विश्व स्तरीय आतिथ्य, बेहतरीन भोजन और प्रमुख शहर स्थानों का अनुभव करें।',
    'spacious air-conditioned room with king-size bed, private balcony, free high-speed wifi, mini bar, flat-screen tv, and modern attached bathroom.':
      'किंग साइज बेड, निजी बालकनी, मुफ्त हाई-स्पीड वाई-फाई, मिनी बार, फ्लैट-स्क्रीन टीवी और आधुनिक बाथरूम के साथ विशाल वातानुकूलित कमरा।',
    'comfortable deluxe room with city view, plush bedding, premium bath amenities, and complimentary breakfast.':
      'शहर के दृश्य, आरामदायक बिस्तर, प्रीमियम स्नान सुविधाओं और मुफ्त नाश्ते के साथ आरामदायक डीलक्स कमरा।',
    'executive suite featuring dedicated workstation, living area, luxury bath with soaking tub, and lounge access.':
      'समर्पित वर्कस्टेशन, लिविंग एरिया, सोकिंग टब के साथ लक्ज़री स्नान और लाउंज एक्सेस वाला एग्जीक्यूटिव सुइट।',
    'heritage city & sabarmati riverfront': 'हेरिटेज शहर और साबरमती रिवरफ्रंट',
    'for sights like gateway of india': 'गेटवे ऑफ इंडिया जैसे दर्शनीय स्थलों के लिए',
    'popular beach resort destination': 'प्रसिद्ध समुद्र तट और रिसॉर्ट गंतव्य',
    'for lake palaces & romantic stays': 'झील के महलों और रोमांटिक प्रवास के लिए',
    'pink city heritage forts & palaces': 'गुलाबी शहर के ऐतिहासिक किले और महल',
    'for its stunning capital architecture': 'अपनी आश्चर्यजनक राजधानी वास्तुकला के लिए',
    'garden city & luxury tech hubs': 'उद्यान शहर और लक्ज़री टेक हब',
    'popular with travellers near you': 'आपके निकट यात्रियों के बीच लोकप्रिय',
    'near airport': 'हवाई अड्डे के पास',
    'near railway station': 'रेलवे स्टेशन के पास',
    'city center': 'शहर के केंद्र में',
    'beachfront': 'समुद्र तट पर',
    'riverside': 'नदी के किनारे',
    'lakeview': 'झील का दृश्य'
  },

  gu: {
    // Top Hotel Chains & Hotel Proper Names
    'the grand royal palace': 'ધ ગ્રાન્ડ રોયલ પેલેસ',
    'grand royal palace': 'ગ્રાન્ડ રોયલ પેલેસ',
    'the taj mahal palace': 'ધ તાજ મહલ પેલેસ',
    'taj mahal palace': 'તાજ મહલ પેલેસ',
    'the leela palace': 'ધ લીલા પેલેસ',
    'leela palace': 'લીલા પેલેસ',
    'the oberoi': 'ધ ઓબેરોય',
    'oberoi grand': 'ઓબેરોય ગ્રાન્ડ',
    'itc grand chola': 'આઇટીસી ગ્રાન્ડ ચોલા',
    'jw marriott': 'જેડબ્લ્યુ મેરિયટ',
    'radisson blu': 'રેડિસન બ્લુ',
    'hyatt regency': 'હયાત રીજેન્સી',
    'grand hyatt': 'ગ્રાન્ડ હયાત',
    'novotel': 'નોવોટેલ',
    'ibis': 'ઇબિસ',
    'ginger': 'જીંજર',
    'lemon tree': 'લેમન ટ્રી',
    'lemon tree hotel': 'લેમન ટ્રી હોટેલ',
    'fortune park': 'ફોર્ચ્યુન પાર્ક',
    'the fern residency': 'ધ ફર્ન રેસિડેન્સી',
    'pride hotel': 'પ્રાઇડ હોટેલ',
    'sarovar portico': 'સરોવર પોર્ટિકો',
    'trident hotel': 'ટ્રાઇડન્ટ હોટેલ',
    'vivanta': 'વિવાન્તા',
    'clarks inn': 'ક્લાર્ક્સ ઇન',
    'comfort inn': 'કમ્ફર્ટ ઇન',
    'country inn': 'કન્ટ્રી ઇન',
    'golden tulip': 'ગોલ્ડન ટ્યૂલિપ',
    'holiday inn': 'હોલિડે ઇન',
    'ramada': 'રમાડા',
    'wyndham': 'વિન્ધમ',
    'marriott': 'મેરિયટ',
    'hilton': 'હિલ્ટન',
    'sheraton': 'શેરેટોન',
    'westin': 'વેસ્ટિન',
    'sofitel': 'સોફિટેલ',
    'pullman': 'પુલમેન',
    'fairmont': 'ફેરમોન્ટ',
    'kempinski': 'કેમ્પિન્સ્કી',
    'shangri-la': 'શાંગરી-લા',
    'four seasons': 'ફોર સીઝન્સ',
    'st. regis': 'સેન્ટ રેજિસ',
    'ritz-carlton': 'રિટ્ઝ-કાર્લટન',
    'banyan tree': 'બનયાન ટ્રી',
    'ananda in the himalayas': 'આનંદા ઇન ધ હિમાલયાસ',
    'wildflower hall': 'વાઇલ્ડફ્લાવર હોલ',
    'rambagh palace': 'રામબાગ પેલેસ',
    'umaid bhawan palace': 'ઉમ્મેદ ભવન પેલેસ',
    'lake palace': 'લેક પેલેસ',
    'shiv niwas palace': 'શિવ નિવાસ પેલેસ',
    'fateh prakash palace': 'ફતેહ પ્રકાશ પેલેસ',
    'heritage resort': 'હેરિટેજ રિસોર્ટ',
    'royal orchid': 'રોયલ ઓર્કિડ',
    'sayaji': 'સયાજી',
    'lords inn': 'લોર્ડ્સ ઇન',
    'lords eco inn': 'લોર્ડ્સ ઇકો ઇન',
    'regenta central': 'રેજેન્ટા સેન્ટ્રલ',
    'regenta resort': 'રેજેન્ટા રિસોર્ટ',

    // Generic Hotel Words & Types
    'hotel': 'હોટેલ',
    'hotels': 'હોટેલ્સ',
    'resort': 'રિસોર્ટ',
    'resorts': 'રિસોર્ટ્સ',
    'palace': 'પેલેસ',
    'palaces': 'મહલ',
    'suites': 'સ્યુટ્સ',
    'suite': 'સ્યુટ',
    'inn': 'ઇન',
    'lodge': 'લોજ',
    'villas': 'વિલા',
    'villa': 'વિલા',
    'cottage': 'કોટેજ',
    'cottages': 'કોટેજીસ',
    'homestay': 'હોમસ્ટે',
    'guest house': 'ગેસ્ટ હાઉસ',
    'manor': 'મેનોર',
    'castle': 'કેસલ',
    'haven': 'હેવન',
    'retreat': 'રીટ્રીટ',
    'oasis': 'ઓએસિસ',
    'sanctuary': 'સેન્ચ્યુરી',
    'residency': 'રેસિડેન્સી',
    'park': 'પાર્ક',
    'gardens': 'ગાર્ડન્સ',
    'garden': 'ગાર્ડન',
    'view': 'વ્યૂ',
    'heights': 'હાઇટ્સ',
    'towers': 'ટાવર્સ',
    'tower': 'ટાવર',
    'plaza': 'પ્લાઝા',
    'club': 'ક્લબ',
    'grand': 'ગ્રાન્ડ',
    'royal': 'રોયલ',
    'classic': 'ક્લાસિક',
    'regency': 'રીજેન્સી',
    'crown': 'ક્રાઉન',
    'imperial': 'ઇમ્પીરીયલ',
    'regal': 'રીગલ',
    'comfort': 'કમ્ફર્ટ',
    'boutique': 'બુટિક',
    'heritage': 'હેરિટેજ',
    'luxury': 'લક્ઝરી',
    'premium': 'પ્રીમિયમ',
    'deluxe': 'ડીલક્સ',
    'executive': 'એક્ઝિક્યુટિવ',
    'presidential': 'પ્રેસિડેન્શિયલ',
    'standard': 'સ્ટાન્ડર્ડ',
    'superior': 'સુપીરિયર',
    'economy': 'ઇકોનોમી',
    'budget': 'બજેટ',
    'express': 'એક્સપ્રેસ',
    'international': 'ઇન્ટરનેશનલ',
    'continental': 'કોન્ટિનેન્ટલ',

    // Room Types & Names
    'deluxe room': 'ડીલક્સ રૂમ',
    'super deluxe room': 'સુપર ડીલક્સ રૂમ',
    'executive room': 'એક્ઝિક્યુટિવ રૂમ',
    'standard room': 'સ્ટાન્ડર્ડ રૂમ',
    'superior room': 'સુપીરિયર રૂમ',
    'presidential suite': 'પ્રેસિડેન્શિયલ સ્યુટ',
    'executive suite': 'એક્ઝિક્યુટિવ સ્યુટ',
    'deluxe suite': 'ડીલક્સ સ્યુટ',
    'royal suite': 'રોયલ સ્યુટ',
    'family suite': 'ફેમિલી સ્યુટ',
    'family room': 'ફેમિલી રૂમ',
    'ocean view room': 'દરિયાઈ વ્યૂ રૂમ',
    'ocean view suite': 'ઓશન વ્યૂ સ્યુટ',
    'sea view room': 'સી વ્યૂ રૂમ',
    'sea view suite': 'સી વ્યૂ સ્યુટ',
    'city view room': 'સિટી વ્યૂ રૂમ',
    'city view suite': 'સિટી વ્યૂ સ્યુટ',
    'garden view room': 'ગાર્ડન વ્યૂ રૂમ',
    'garden view villa': 'ગાર્ડન વ્યૂ વિલા',
    'pool view room': 'પૂલ વ્યૂ રૂમ',
    'poolside cottage': 'પૂલસાઇડ કોટેજ',
    'lake view room': 'લેક વ્યૂ રૂમ',
    'mountain view room': 'માઉન્ટેન વ્યૂ રૂમ',
    'valley view room': 'વેલી વ્યૂ રૂમ',
    'single room': 'સિંગલ રૂમ',
    'double room': 'ડબલ રૂમ',
    'twin room': 'ટ્વિન રૂમ',
    'studio apartment': 'સ્ટુડિયો એપાર્ટમેન્ટ',
    'penthouse suite': 'પેન્ટહાઉસ સ્યુટ',
    'luxury tent': 'લક્ઝરી ટેન્ટ',
    'dormitory': 'ડોર્મિટરી',

    // Bed Types
    'king bed': 'કિંગ બેડ',
    'king size bed': 'કિંગ સાઇઝ બેડ',
    'queen bed': 'ક્વીન બેડ',
    'queen size bed': 'ક્વીન સાઇઝ બેડ',
    'double bed': 'ડબલ બેડ',
    'single bed': 'સિંગલ બેડ',
    'twin beds': 'ટ્વિન બેડ્સ',
    'bunk bed': 'બંક બેડ',
    'sofa bed': 'સોફા બેડ',

    // Amenities & Facilities
    'free wifi': 'મફત વાઇ-ફાઇ',
    'free wi-fi': 'મફત વાઇ-ફાઇ',
    'wifi': 'વાઇ-ફાઇ',
    'wi-fi': 'વાઇ-ફાઇ',
    'high-speed wifi': 'હાઇ-સ્પીડ વાઇ-ફાઇ',
    'swimming pool': 'સ્વિમિંગ પૂલ',
    'infinity pool': 'ઇન્ફિનિટી પૂલ',
    'private pool': 'પ્રાઇવેટ પૂલ',
    'spa': 'સ્પા',
    'spa & wellness': 'સ્પા અને વેલનેસ',
    'fitness center': 'ફિટનેસ સેન્ટર',
    'gym': 'જીમ',
    'restaurant': 'રેસ્ટોરન્ટ',
    'multi-cuisine restaurant': 'મલ્ટી-કુઝિન રેસ્ટોરન્ટ',
    'fine dining': 'ફાઇન ડાઇનિંગ',
    'bar': 'બાર',
    'lounge': 'લાઉન્જ',
    'bar & lounge': 'બાર અને લાઉન્જ',
    'room service': 'રૂમ સર્વિસ',
    '24/7 room service': '24/7 રૂમ સર્વિસ',
    'free breakfast': 'મફત નાસ્તો',
    'breakfast included': 'નાસ્તો સામેલ',
    'complimentary breakfast': 'મફત નાસ્તો',
    'buffet breakfast': 'બુફે નાસ્તો',
    'air conditioning': 'એર કન્ડિશનિંગ (AC)',
    'ac': 'એસી',
    'central ac': 'સેન્ટ્રલ એસી',
    'parking': 'પાર્કિંગ',
    'free parking': 'મફત પાર્કિંગ',
    'valet parking': 'વાલે પાર્કિંગ',
    'airport shuttle': 'એરપોર્ટ શટલ',
    'airport transfer': 'એરપોર્ટ ટ્રાન્સફર',
    '24/7 front desk': '24/7 ફ્રન્ટ ડેસ્ક',
    'elevator': 'લિફ્ટ (Elevator)',
    'lift': 'લિફ્ટ',
    'laundry service': 'લોન્ડ્રી સેવા',
    'dry cleaning': 'ડ્રાય ક્લીનિંગ',
    'power backup': 'પાવર બેકઅપ',
    'cctv': 'સીસીટીવી સર્વેલન્સ',
    'cctv security': 'સીસીટીવી સુરક્ષા',
    'security': 'સિક્યોરિટી ગાર્ડ',
    'conference room': 'કોન્ફરન્સ રૂમ',
    'banquet hall': 'બેન્ક્વેટ હોલ',
    'business center': 'બિઝનેસ સેન્ટર',
    'balcony': 'બાલ્કની',
    'private balcony': 'પ્રાઇવેટ બાલ્કની',
    'terrace': 'ટેરેસ',
    'garden area': 'બગીચો વિસ્તાર',
    'mini bar': 'મિની બાર',
    'electric kettle': 'ઇલેક્ટ્રિક કીટલી',
    'tea/coffee maker': 'ચા/કોફી મેકર',
    'coffee maker': 'કોફી મેકર',
    'hot water': 'ગરમ પાણી (24/7)',
    'geyser': 'ગીઝર',
    'smart tv': 'સ્માર્ટ ટીવી',
    'flat-screen tv': 'ફ્લેટ-સ્ક્રીન ટીવી',
    'cable tv': 'કેબલ ટીવી',
    'safe locker': 'સેફ લોકર',
    'in-room safe': 'રૂમ સેફ',
    'bathtub': 'બાથટબ',
    'soaking tub': 'સોકિંગ ટબ',
    'shower': 'શાવર',
    'rain shower': 'રેઇન શાવર',
    'hair dryer': 'હેર ડ્રાયર',
    'iron & board': 'ઇસ્ત્રી અને બોર્ડ',
    'bathrobe': 'બાથરોબ',
    'slippers': 'સ્લીપર્સ',
    'toiletries': 'પ્રીમિયમ ટોઇલેટરીઝ',
    'wheelchair accessible': 'વ્હીલચેર સુલભ',
    'doctor on call': 'ઓન-કોલ ડોક્ટર',
    'daily housekeeping': 'દૈનિક હાઉસકીપિંગ',
    'housekeeping': 'હાઉસકીપિંગ',
    'soundproof rooms': 'સાઉન્ડપ્રૂફ રૂમ્સ',
    'smoke detector': 'સ્મોક ડિટેક્ટર',
    'fire extinguisher': 'અગ્નિશામક',
    'non-smoking': 'નોન-સ્મોકિંગ',
    'smoking room': 'સ્મોકિંગ રૂમ',
    'pet friendly': 'પેટ ફ્રેન્ડલી',
    'kids play area': 'બાળકો માટે રમત વિસ્તાર',
    'ev charging station': 'ઇવી ચાર્જિંગ સ્ટેશન',

    // Indian Cities & States
    'ahmedabad': 'અમદાવાદ',
    'mumbai': 'મુંબઈ',
    'delhi': 'દિલ્હી',
    'new delhi': 'નવી દિલ્હી',
    'delhi ncr': 'દિલ્હી એનસીઆર',
    'bengaluru': 'બેંગલુરુ',
    'bangalore': 'બેંગ્લોર',
    'hyderabad': 'હૈદરાબાદ',
    'chennai': 'ચેન્નઈ',
    'kolkata': 'કોલકાતા',
    'pune': 'પુણે',
    'jaipur': 'જયપુર',
    'udaipur': 'ઉદયપુર',
    'goa': 'ગોવા',
    'north goa': 'નોર્થ ગોવા',
    'south goa': 'સાઉથ ગોવા',
    'surat': 'સૂરત',
    'vadodara': 'વડોદરા',
    'baroda': 'બરોડા',
    'rajkot': 'રાજકોટ',
    'lucknow': 'લખનૌ',
    'kanpur': 'કાનપુર',
    'nagpur': 'નાગપુર',
    'indore': 'ઇન્દોર',
    'bhopal': 'ભોપાલ',
    'varanasi': 'વારાણસી',
    'agra': 'આગ્રા',
    'amritsar': 'અમૃતસર',
    'chandigarh': 'ચંદીગઢ',
    'jodhpur': 'જોધપુર',
    'jaisalmer': 'જૈસલમેર',
    'shimla': 'શિમલા',
    'manali': 'મનાલી',
    'dharamshala': 'ધર્મશાળા',
    'rishikesh': 'ઋષિકેશ',
    'haridwar': 'હરિદ્વાર',
    'dehradun': 'દહેરાદૂન',
    'mussoorie': 'મસૂરી',
    'nainital': 'નૈનીતાલ',
    'munnar': 'મુન્નાર',
    'kochi': 'કોચી',
    'cochin': 'કોચિન',
    'trivandrum': 'ત્રિવેન્દ્રમ',
    'thiruvananthapuram': 'તિરુવનંતપુરમ',
    'alleppey': 'અલેપ્પી',
    'alappuzha': 'અલાપ્પુઝા',
    'ooty': 'ઊટી',
    'kodaikanal': 'કોડાઈકનાલ',
    'mysuru': 'મૈસુરુ',
    'mysore': 'મૈસૂર',
    'coorg': 'કુર્ગ',
    'madurai': 'મદુરાઈ',
    'coimbatore': 'કોયમ્બતૂર',
    'visakhapatnam': 'વિશાખાપટ્ટનમ',
    'vijayawada': 'વિજયવાડા',
    'tirupati': 'તિરુપતિ',
    'bhubaneswar': 'ભુવનેશ્વર',
    'puri': 'પુરી',
    'patna': 'પટના',
    'ranchi': 'રાંચી',
    'raipur': 'રાયપુર',
    'guwahati': 'ગુવાહાટી',
    'shillong': 'શિલોંગ',
    'gangtok': 'ગંગટોક',
    'darjeeling': 'દાર્જિલિંગ',
    'srinagar': 'શ્રીનગર',
    'leh': 'લેહ',
    'ladakh': 'લદ્દાખ',
    'jammu': 'જમ્મુ',
    'noida': 'નોઈડા',
    'greater noida': 'ગ્રેટર નોઈડા',
    'gurugram': 'ગુરુગ્રામ',
    'gurgaon': 'ગુડગાંવ',
    'faridabad': 'ફરીદાબાદ',
    'ghaziabad': 'ગાઝિયાબાદ',
    'india': 'ભારત',
    'gujarat': 'ગુજરાત',
    'maharashtra': 'મહારાષ્ટ્ર',
    'rajasthan': 'રાજસ્થાન',
    'karnataka': 'કર્ણાટક',
    'tamil nadu': 'તમિલનાડુ',
    'kerala': 'કેરળ',
    'uttar pradesh': 'ઉત્તર પ્રદેશ',
    'madhya pradesh': 'મધ્ય પ્રદેશ',
    'himachal pradesh': 'હિમાચલ પ્રદેશ',
    'uttarakhand': 'ઉત્તરાખંડ',
    'punjab': 'પંજાબ',
    'haryana': 'હરિયાણા',
    'west bengal': 'પશ્ચિમ બંગાળ',
    'bihar': 'બિહાર',
    'odisha': 'ઓડિશા',
    'assam': 'આસામ',
    'telangana': 'તેલંગાણા',
    'andhra pradesh': 'આંધ્ર પ્રદેશ',
    'jammu and kashmir': 'જમ્મુ અને કાશ્મીર',

    // Common Descriptions & Location Features
    'luxury hospitality with world-class amenities and verified booking guarantees.':
      'વિશ્વસ્તરીય સુવિધાઓ અને વેરિફાઇડ બુકિંગ ગેરંટી સાથે આલીશાન આતિથ્ય.',
    'experience world-class hospitality, fine dining, and prime city locations.':
      'વિશ્વકક્ષાનું આતિથ્ય, ઉત્કૃષ્ટ ભોજન અને મુખ્ય શહેર સ્થળોનો અનુભવ કરો.',
    'spacious air-conditioned room with king-size bed, private balcony, free high-speed wifi, mini bar, flat-screen tv, and modern attached bathroom.':
      'કિંગ સાઈઝ બેડ, પ્રાઈવેટ બાલ્કની, ફ્રી હાઈ-સ્પીડ વાઈ-ફાઈ, મિની બાર, ફ્લેટ-સ્ક્રીન ટીવી અને મોર્ડન બાથરૂમ સાથેનો વિશાળ એર-કન્ડિશન્ડ રૂમ.',
    'comfortable deluxe room with city view, plush bedding, premium bath amenities, and complimentary breakfast.':
      'સિટી વ્યૂ, આરામદાયક પથારી, પ્રીમિયમ બાથ સુવિધાઓ અને મફત નાસ્તા સાથેનો આરામદાયક ડીલક્સ રૂમ.',
    'executive suite featuring dedicated workstation, living area, luxury bath with soaking tub, and lounge access.':
      'ડેડિકેટેડ વર્કસ્ટેશન, લિવિંગ એરિયા, સોકિંગ ટબ સાથે લક્ઝરી બાથ અને લાઉન્જ એક્સેસ ધરાવતો એક્ઝિક્યુટિવ સ્યુટ.',
    'heritage city & sabarmati riverfront': 'હેરિટેજ સિટી અને સાબરમતી રિવરફ્રન્ટ',
    'for sights like gateway of india': 'ગેટવે ઓફ ઇન્ડિયા જેવા દર્શનીય સ્થળો માટે',
    'popular beach resort destination': 'લોકપ્રિય બીચ અને રિસોર્ટ સ્થળ',
    'for lake palaces & romantic stays': 'લેક પેલેસ અને રોમેન્ટિક સ્ટે માટે',
    'pink city heritage forts & palaces': 'પિંક સિટીના ઐતિહાસિક કિલ્લાઓ અને મહેલો',
    'for its stunning capital architecture': 'તેના અદભુત પાટનગર સ્થાપત્ય માટે',
    'garden city & luxury tech hubs': 'ગાર્ડન સિટી અને લક્ઝરી ટેક હબ',
    'popular with travellers near you': 'તમારી નજીકના પ્રવાસીઓમાં લોકપ્રિય',
    'near airport': 'એરપોર્ટ નજીક',
    'near railway station': 'રેલ્વે સ્ટેશન નજીક',
    'city center': 'શહેરના કેન્દ્રમાં',
    'beachfront': 'દરિયા કિનારે',
    'riverside': 'નદી કિનારે',
    'lakeview': 'તળાવનું દૃશ્ય'
  }
};

// Phonetic syllable mapping for unseen English words/names to Hindi (Devanagari) & Gujarati
const PHONETIC_MAP = {
  hi: {
    // Multi-letter combinations
    'tion': 'शन', 'sion': 'शन', 'tious': 'शस', 'cious': 'शस',
    'sh': 'श', 'ch': 'च', 'chh': 'छ', 'kh': 'ख', 'gh': 'घ',
    'jh': 'झ', 'th': 'थ', 'dh': 'ध', 'ph': 'फ', 'bh': 'भ',
    'wh': 'व', 'ck': 'क', 'qu': 'क्व', 'ee': 'ी', 'oo': 'ू',
    'ea': 'ी', 'ai': 'ै', 'ay': 'े', 'ou': 'ौ', 'ow': 'ौ',
    'ar': 'ार', 'er': 'र', 'or': 'ॉर', 'ur': 'र',
    // Consonants
    'b': 'ब', 'c': 'क', 'd': 'ड', 'f': 'फ', 'g': 'ग',
    'h': 'ह', 'j': 'ज', 'k': 'क', 'l': 'ल', 'm': 'म',
    'n': 'न', 'p': 'प', 'q': 'क', 'r': 'र', 's': 'स',
    't': 'ट', 'v': 'व', 'w': 'व', 'x': 'क्स', 'y': 'य',
    'z': 'ज़',
    // Vowels
    'a': 'ा', 'e': 'े', 'i': 'ि', 'o': 'ो', 'u': 'ु'
  },
  gu: {
    // Multi-letter combinations
    'tion': 'શન', 'sion': 'શન', 'tious': 'શસ', 'cious': 'શસ',
    'sh': 'શ', 'ch': 'ચ', 'chh': 'છ', 'kh': 'ખ', 'gh': 'ઘ',
    'jh': 'ઝ', 'th': 'થ', 'dh': 'ધ', 'ph': 'ફ', 'bh': 'ભ',
    'wh': 'વ', 'ck': 'ક', 'qu': 'ક્વ', 'ee': 'ી', 'oo': 'ૂ',
    'ea': 'ી', 'ai': 'ૈ', 'ay': 'ે', 'ou': 'ૌ', 'ow': 'ૌ',
    'ar': 'ાર', 'er': 'ર', 'or': 'ોર', 'ur': 'ર',
    // Consonants
    'b': 'બ', 'c': 'ક', 'd': 'ડ', 'f': 'ફ', 'g': 'ગ',
    'h': 'હ', 'j': 'જ', 'k': 'ક', 'l': 'લ', 'm': 'મ',
    'n': 'ન', 'p': 'પ', 'q': 'ક', 'r': 'ર', 's': 'સ',
    't': 'ટ', 'v': 'વ', 'w': 'વ', 'x': 'ક્સ', 'y': 'ય',
    'z': 'ઝ',
    // Vowels
    'a': 'ા', 'e': 'ે', 'i': 'િ', 'o': 'ો', 'u': 'ુ'
  }
};

const INITIAL_VOWELS = {
  hi: { 'a': 'अ', 'aa': 'आ', 'i': 'इ', 'ee': 'ई', 'u': 'उ', 'oo': 'ऊ', 'e': 'ए', 'ai': 'ऐ', 'o': 'ओ', 'au': 'औ' },
  gu: { 'a': 'અ', 'aa': 'આ', 'i': 'ઇ', 'ee': 'ઈ', 'u': 'ઉ', 'oo': 'ઊ', 'e': 'એ', 'ai': 'ઐ', 'o': 'ઓ', 'au': 'ઔ' }
};

/**
 * Phonetically transliterates a single English word into Hindi or Gujarati script
 */
export function transliterateWord(word, targetLang = 'hi') {
  if (!word || targetLang === 'en') return word;
  const langMap = PHONETIC_MAP[targetLang];
  const initialVowels = INITIAL_VOWELS[targetLang];
  if (!langMap) return word;

  const lower = word.toLowerCase().trim();
  if (!lower) return word;

  // Check if starts with a vowel sound
  let res = '';
  let i = 0;
  if (lower.startsWith('aa')) {
    res += initialVowels['aa'];
    i = 2;
  } else if (initialVowels[lower[0]]) {
    res += initialVowels[lower[0]];
    i = 1;
  }

  while (i < lower.length) {
    // 4-letter
    if (i + 4 <= lower.length && langMap[lower.substring(i, i + 4)]) {
      res += langMap[lower.substring(i, i + 4)];
      i += 4;
    }
    // 3-letter
    else if (i + 3 <= lower.length && langMap[lower.substring(i, i + 3)]) {
      res += langMap[lower.substring(i, i + 3)];
      i += 3;
    }
    // 2-letter
    else if (i + 2 <= lower.length && langMap[lower.substring(i, i + 2)]) {
      res += langMap[lower.substring(i, i + 2)];
      i += 2;
    }
    // 1-letter
    else if (langMap[lower[i]]) {
      res += langMap[lower[i]];
      i += 1;
    } else {
      res += lower[i];
      i += 1;
    }
  }

  return res || word;
}

/**
 * Main Dynamic Text Translator
 * Translates hotel names, room types, amenities, descriptions, cities, etc.
 * 
 * @param {string} text - Raw database or API text to translate
 * @param {string} targetLang - Target language code ('en', 'hi', 'gu')
 * @returns {string} Translated text in the target language
 */
export function translateDynamicText(text, targetLang = 'en') {
  if (!text && text !== 0) return '';
  const str = String(text).trim();
  if (!str) return '';

  const lang = (targetLang || 'en').split('-')[0].toLowerCase();
  if (lang === 'en') return str;
  if (lang !== 'hi' && lang !== 'gu') return str;

  // 1. Check Memory Cache
  const cacheKey = `${lang}:${str}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey);
  }

  const dict = dynamicLexicon[lang] || {};
  const lowerStr = str.toLowerCase();

  // 2. Exact match in dynamic dictionary
  if (dict[lowerStr]) {
    const result = dict[lowerStr];
    translationCache.set(cacheKey, result);
    return result;
  }

  // 3. Multi-word phrase lookups (e.g. "Taj Mahal Palace Resort & Spa")
  // Try longest-match phrase replacement first
  let translatedStr = str;
  let hasReplaced = false;

  // Sort dictionary keys by length descending to match longer phrases first
  const phraseKeys = Object.keys(dict).filter(k => k.includes(' '));
  for (const phrase of phraseKeys) {
    const regex = new RegExp(`\\b${phrase.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'gi');
    if (regex.test(translatedStr)) {
      translatedStr = translatedStr.replace(regex, dict[phrase]);
      hasReplaced = true;
    }
  }

  // 4. Word-by-word token translation
  const tokens = translatedStr.split(/(\s+|[.,/&()\-–—:;]+)/);
  const resultTokens = tokens.map(token => {
    const clean = token.trim().toLowerCase();
    if (!clean) return token;

    // Check single word in dynamic dictionary
    if (dict[clean]) {
      hasReplaced = true;
      return dict[clean];
    }

    // Check if token is already in non-Latin script (Devanagari, Gujarati)
    if (/[\u0900-\u097F\u0A80-\u0AFF]/.test(token)) {
      return token;
    }

    // Check if purely numbers or punctuation
    if (/^[\d.,/&()\-–—:;%$₹]+$/.test(token)) {
      return token;
    }

    // If whole string was partially replaced or looks like a proper name, transliterate
    if (clean.length > 1 && /^[a-zA-Z]+$/.test(clean)) {
      return transliterateWord(token, lang);
    }

    return token;
  });

  const finalResult = resultTokens.join('');
  translationCache.set(cacheKey, finalResult);
  return finalResult;
}

export default translateDynamicText;
