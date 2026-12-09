// Presentation-only assets. No programme/campus eligibility or database mappings.
export const universityAssets = {
  UITM: {
    code:'UiTM', name:'Universiti Teknologi MARA', website:'https://uitm.edu.my/',
    logo:'/images/universities/uitm/logo-official.png', campus:'/images/universities/uitm/campus.jpg',
    logoSource:'https://uitm.edu.my/images/template/logo_uitm_850x366.png',
    logoPage:'https://uitm.edu.my/en/discover-uitm/corporate-information/uitm-logo',
    campusSource:'https://uitm.edu.my/images/background/Canseleri.jpg',
    campusPage:'https://uitm.edu.my/en/discover-uitm/about-uitm',
    caption:{en:'UiTM · Chancellery surroundings',bm:'UiTM · Persekitaran Canseleri'}
  },
  UPSI: {
    code:'UPSI', name:'Universiti Pendidikan Sultan Idris', website:'https://www.upsi.edu.my/',
    logo:'/images/universities/upsi/logo.png', campus:'/images/universities/upsi/campus.jpg',
    logoSource:'https://www.upsi.edu.my/wp-content/uploads/2025/07/Logo-UPSI-2018-Confirm-With-Stroke.png',
    logoPage:'https://www.upsi.edu.my/legacy/',
    campusSource:'https://www.upsi.edu.my/wp-content/uploads/2025/09/DJI_0502-2ii.jpg',
    campusPage:'https://www.upsi.edu.my/',
    caption:{en:'UPSI · Campus aerial view',bm:'UPSI · Pemandangan udara kampus'}
  },
  UTHM: {
    code:'UTHM', name:'Universiti Tun Hussein Onn Malaysia', website:'https://www.uthm.edu.my/',
    logo:'/images/universities/uthm/logo.png', campus:'/images/universities/uthm/student-residence.jpg',
    logoSource:'https://korporat.uthm.edu.my/images/phocadownload/Official-Logo-UTHM-2026.png',
    logoPage:'https://korporat.uthm.edu.my/en/downloads/8-logo/9-logo-rasmi-uthm',
    campusSource:'user-provided:UTHMPIC.jpg', campusSourceType:'USER_PROVIDED',
    campusPosition:'50% 100%', campusAspectRatio:'2 / 1',
    caption:{en:'UTHM · Student residential college entrance',bm:'UTHM · Pintu masuk kolej kediaman pelajar'},
    alt:{en:'Entrance and buildings of the UTHM student residential college, with the UTHM sign in the foreground',bm:'Pintu masuk dan bangunan kolej kediaman pelajar UTHM, dengan papan tanda UTHM di hadapan'}
  },
  UTM: {
    code:'UTM', name:'Universiti Teknologi Malaysia', website:'https://www.utm.my/',
    logo:'/images/universities/utm/logo.png', campus:'/images/universities/utm/campus.jpg',
    logoSource:'https://brand.utm.my/wp-content/uploads/sites/21/2025/10/LOGOUTM.png',
    logoPage:'https://brand.utm.my/use-of-logo/',
    campusSource:'https://www.utm.my/wp-content/uploads/sites/554/2019/01/utm.jpg',
    campusPage:'https://www.utm.my/about/',
    caption:{en:'UTM · Johor Bahru campus',bm:'UTM · Kampus Johor Bahru'}
  }
};
export function universityAsset(code) { return universityAssets[String(code||'').trim().toUpperCase()] || null; }
