// Every watch sold on mtmstore.net, plus one hexagonal study that is not a product.
// engrave: the product page offers a name on the back.
const store = (h) => `https://mtmstore.net/products/${encodeURIComponent(h)}`;
const GULF = [['kw', 'الكويت'], ['sa', 'السعودية'], ['ae', 'الإمارات'], ['qa', 'قطر'], ['bh', 'البحرين'], ['om', 'عُمان']];

export const SHAPES = [['rect', 'مستطيل'], ['round', 'دائري'], ['square', 'مربع'], ['octagon', 'ثماني'], ['hexagon', 'سداسي']];

export const WATCHES = [
  {id: 'sadu-alleil', name: 'سدو الليل', shape: 'rect', dial: 'sadu_night', metal: 'gold', hands: 'dauphine', handColor: 'gold', crown: 'cabochon', straps: ['black', 'brown'], croc: true, engrave: true, url: store('sadu-alleil')},
  {id: 'sadu-alnahar', name: 'سدو النهار', shape: 'rect', dial: 'sadu_day', metal: 'steel', hands: 'dauphine', handColor: 'gold', straps: ['black', 'brown'], engrave: true, url: store('sadu-alnahar')},
  {id: 'al-mihrab', name: 'المحراب', shape: 'rect', dial: 'mihrab', metal: 'steel', hands: 'leaf', handColor: 'gold', straps: ['black', 'brown'], croc: true, engrave: true, url: store('al-mihrab')},
  {id: 'al-arqam', name: 'الأرقام العربية', shape: 'rect', dial: 'arqam', metal: 'steel', hands: 'leaf', handColor: 'blue', straps: ['black', 'brown'], croc: true, engrave: true, url: store('al-arqam-al-arabiya')},
  {id: 'bawabat-alwatan', name: 'بوابة الوطن', shape: 'rect', dial: 'bawaba', metal: 'steel', hands: 'leaf', handColor: 'blue', straps: ['brown', 'black'], croc: true, url: store('bawabat-alwatan')},
  ...GULF.map(([c, n]) => ({id: `alwatan-${c}`, name: `الوطن ${n}`, shape: 'rect', dial: `watan_${c}`, metal: 'steel', hands: 'leaf', handColor: 'black', straps: ['black'], croc: true, url: store(`ساعة-الوطن-${n}`)})),
  {id: 'mtm-gold-arabic', name: 'ذهبي بأرقام عربية', shape: 'round', dial: 'gold', metal: 'goldSatin', hands: 'dauphine', handColor: 'gold', seconds: true, straps: ['brown'], croc: true, engrave: true, url: store('mtm-gold-arabic')},
  {id: 'mtm-bronze-arabic', name: 'برونزي بأرقام عربية', shape: 'round', dial: 'bronze', metal: 'bronze', hands: 'skeleton', handColor: 'bronze', seconds: true, straps: ['brown'], thread: 0xb98a5a, engrave: true, url: store('mtm-bronze-arabic')},
  {id: 'mtm-amber', name: 'كهرمان', shape: 'round', dial: 'amber', metal: 'steel', hands: 'baton', handColor: 'steel', seconds: true, straps: ['black'], croc: true, engrave: true, url: store('mtm-amber')},
  ...GULF.map(([c, n]) => ({id: `shams-${c}`, name: `شمس الوطن ${n}`, shape: 'round', dial: `shams_${c}`, metal: 'steel', hands: 'sword', handColor: 'steel', seconds: true, straps: ['black'], engrave: true, url: store('shams-alwatan')})),
  {id: 'alwatan-square', name: 'وطن إطاري مربع', shape: 'square', dial: 'student', metal: 'steel', hands: 'baton', handColor: 'steel', seconds: true, bracelet: true, url: store('وطن-إطاري-مربع')},
  {id: 'salmat-lilmajd', name: 'سلمت للمجد', shape: 'octagon', dial: 'salmat', metal: 'brushed', hands: 'dauphine', handColor: 'steel', seconds: true, crown: 'hex', bracelet: true, engrave: true, url: store('mtm-national-day-edition-blue')},
  {id: 'hexagon-study', name: 'سداسي (تصميم تجريبي)', shape: 'hexagon', dial: 'hexa', metal: 'steel', hands: 'dauphine', handColor: 'steel', seconds: true, straps: ['black'], croc: true, study: true},
];
