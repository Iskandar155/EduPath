// Versioned questionnaire supplied by the project owner. Never translate IDs.
export const ASSESSMENT_VERSION = 'career-interest-skills-v1';
export const CATEGORY_ORDER = ['TECHNOLOGY', 'HEALTH_SCIENCE', 'ENGINEERING', 'BUSINESS', 'CREATIVE', 'EDUCATION_SOCIAL'];
export const bilingual = (bm, en) => ({ bm, en });
export const CATEGORY_NAMES = {
  TECHNOLOGY: bilingual('Teknologi', 'Technology'),
  HEALTH_SCIENCE: bilingual('Sains Kesihatan', 'Health Science'),
  ENGINEERING: bilingual('Kejuruteraan', 'Engineering'),
  BUSINESS: bilingual('Perniagaan', 'Business'),
  CREATIVE: bilingual('Kreatif', 'Creative'),
  EDUCATION_SOCIAL: bilingual('Pendidikan dan Sosial', 'Education & Social')
};
export const STUDY_FIELDS = {
  TECHNOLOGY: bilingual(['Sains Komputer', 'Kejuruteraan Perisian', 'Teknologi Maklumat', 'Keselamatan Siber', 'Sains Data'], ['Computer Science', 'Software Engineering', 'Information Technology', 'Cybersecurity', 'Data Science']),
  HEALTH_SCIENCE: bilingual(['Perubatan', 'Kejururawatan', 'Sains Bioperubatan', 'Farmasi', 'Bioteknologi'], ['Medicine', 'Nursing', 'Biomedical Science', 'Pharmacy', 'Biotechnology']),
  ENGINEERING: bilingual(['Kejuruteraan Mekanikal', 'Kejuruteraan Elektrik', 'Kejuruteraan Awam', 'Mekatronik', 'Teknologi Kejuruteraan'], ['Mechanical Engineering', 'Electrical Engineering', 'Civil Engineering', 'Mechatronics', 'Engineering Technology']),
  BUSINESS: bilingual(['Pentadbiran Perniagaan', 'Perakaunan', 'Kewangan', 'Pemasaran', 'Keusahawanan'], ['Business Administration', 'Accounting', 'Finance', 'Marketing', 'Entrepreneurship']),
  CREATIVE: bilingual(['Reka Bentuk Grafik', 'Multimedia', 'Animasi', 'Media Digital', 'Seni Kreatif'], ['Graphic Design', 'Multimedia', 'Animation', 'Digital Media', 'Creative Arts']),
  EDUCATION_SOCIAL: bilingual(['Pendidikan', 'Psikologi', 'Kaunseling', 'Komunikasi', 'Sains Sosial'], ['Education', 'Psychology', 'Counselling', 'Communication', 'Social Sciences'])
};
const [T, H, E, B, C, S] = CATEGORY_ORDER;
const rows = [
  ['Apakah aktiviti yang paling anda gemari?', 'Which activities do you enjoy the most?', [
    [T, 'Mencuba aplikasi, komputer atau teknologi baharu.', 'Exploring new applications, computers, or technologies.'],
    [H, 'Mengkaji tentang manusia, haiwan atau kesihatan.', 'Learning about humans, animals, or health.'],
    [E, 'Membina, memasang atau membaiki peralatan.', 'Building, assembling, or repairing equipment.'],
    [B, 'Menjual produk atau merancang perniagaan kecil.', 'Selling products or planning a small business.'],
    [C, 'Melukis, mereka bentuk atau menghasilkan kandungan kreatif.', 'Drawing, designing, or creating content.'],
    [S, 'Membantu, mengajar atau memberi nasihat kepada orang lain.', 'Helping, teaching, or advising others.']
  ]],
  ['Jika sekolah mengadakan pertandingan projek, projek manakah yang anda ingin sertai?', 'If your school organized a project competition, which project would you choose?', [
    [E, 'Menghasilkan robot atau alat elektronik.', 'Creating robots or electronic devices.'],
    [C, 'Mereka bentuk poster, animasi atau video.', 'Designing posters, animations, or videos.'],
    [T, 'Membangunkan aplikasi atau laman web.', 'Developing applications or websites.'],
    [H, 'Menjalankan eksperimen sains atau kesihatan.', 'Conducting science or health experiments.'],
    [B, 'Mengurus jualan atau mencari keuntungan projek.', 'Managing sales or project profits.'],
    [S, 'Menganjurkan aktiviti pendidikan atau kemasyarakatan.', 'Organizing educational or community activities.']
  ]],
  ['Subjek atau bidang manakah yang paling menarik minat anda?', 'Which subjects or fields interest you the most?', [
    [H, 'Biologi dan Sains Kesihatan.', 'Biology and Health Sciences.'],
    [T, 'Asas Sains Komputer dan Teknologi Maklumat.', 'Computer Science Fundamentals and Information Technology.'],
    [E, 'Fizik dan Reka Bentuk Teknologi.', 'Physics and Design and Technology.'],
    [B, 'Perniagaan, Ekonomi dan Perakaunan.', 'Business, Economics, and Accounting.'],
    [C, 'Pendidikan Seni Visual dan Reka Bentuk.', 'Visual Arts and Design.'],
    [S, 'Bahasa, Sejarah dan Pendidikan.', 'Languages, History, and Education.']
  ]],
  ['Apakah kemahiran yang anda rasa paling baik anda kuasai?', 'Which skills do you believe you are best at?', [
    [T, 'Menyelesaikan masalah menggunakan logik dan komputer.', 'Solving problems using logic and computers.', 'Pemikiran Logik', 'Logical Thinking'],
    [S, 'Memahami dan menerangkan sesuatu kepada orang lain.', 'Understanding and explaining concepts to others.', 'Komunikasi', 'Communication'],
    [C, 'Menghasilkan idea, lukisan atau reka bentuk menarik.', 'Creating interesting ideas, drawings, or designs.', 'Kreativiti', 'Creativity'],
    [B, 'Mengurus wang, masa atau merancang aktiviti.', 'Managing money, time, or planning activities.', 'Perancangan', 'Planning'],
    [E, 'Memasang, membina atau membaiki peralatan.', 'Assembling, building, or repairing equipment.', 'Penyelesaian Masalah Praktikal', 'Practical Problem-Solving'],
    [H, 'Membuat pemerhatian dan menjalankan penyiasatan.', 'Making observations and conducting investigations.', 'Pemerhatian Saintifik', 'Scientific Observation']
  ]],
  ['Apabila menghadapi masalah yang sukar, apakah tindakan yang biasa anda lakukan?', 'When facing a difficult problem, what do you usually do?', [
    [T, 'Menganalisis masalah secara logik untuk mencari penyelesaian.', 'Analyze the problem logically to find a solution.', 'Pemikiran Analitis', 'Analytical Thinking'],
    [E, 'Menguji beberapa kaedah sehingga menemui penyelesaian.', 'Test different methods until a solution is found.', 'Penyelesaian Masalah Teknikal', 'Troubleshooting'],
    [H, 'Mengumpul bukti dan menyiasat punca masalah.', 'Gather evidence and investigate the cause.', 'Penyiasatan', 'Investigation'],
    [S, 'Berbincang dan mendapatkan pandangan orang lain.', "Discuss the problem and seek others' opinions.", 'Kerjasama', 'Collaboration'],
    [C, 'Mencari pendekatan yang kreatif dan berbeza.', 'Find creative and different approaches.', 'Penyelesaian Masalah Kreatif', 'Creative Problem-Solving'],
    [B, 'Menyusun strategi berdasarkan masa, kos dan hasil.', 'Plan strategies based on time, cost, and outcomes.', 'Perancangan Strategik', 'Strategic Planning']
  ]],
  ['Dalam tugasan berkumpulan, apakah peranan yang anda paling yakin boleh lakukan?', 'In a group assignment, which role are you most confident in performing?', [
    [B, 'Ketua kumpulan yang mengurus tugas dan jadual.', 'Team leader who manages tasks and schedules.', 'Kepimpinan', 'Leadership'],
    [C, 'Pereka bahan pembentangan dan visual.', 'Designer of presentation materials and visuals.', 'Reka Bentuk Visual', 'Visual Design'],
    [T, 'Penyelesai masalah teknikal atau komputer.', 'Technical or computer problem solver.', 'Penyelesaian Masalah Teknikal Komputer', 'Technical Problem-Solving'],
    [S, 'Pembentang yang menerangkan hasil kepada orang lain.', 'Presenter who explains results to others.', 'Pengucapan Awam', 'Public Speaking'],
    [E, 'Pembina model atau prototaip projek.', 'Builder of models or project prototypes.', 'Pembangunan Amali', 'Hands-on Development'],
    [H, 'Penyelidik yang mengumpul dan menganalisis maklumat.', 'Researcher who collects and analyzes information.', 'Penyelidikan', 'Research']
  ]],
  ['Antara kemahiran berikut, yang manakah anda paling yakin untuk gunakan dalam sesuatu projek?', 'Which of the following skills are you most confident using in a project?', [
    [T, 'Menulis arahan atau menggunakan komputer untuk menyelesaikan tugas.', 'Writing instructions or using computers to complete tasks.', 'Kemahiran Digital', 'Digital Skills'],
    [B, 'Membuat pengiraan dan merancang perbelanjaan.', 'Performing calculations and planning expenses.', 'Perancangan Berangka', 'Numerical Planning'],
    [S, 'Memahami perasaan dan keperluan orang lain.', "Understanding other people's feelings and needs.", 'Empati', 'Empathy'],
    [C, 'Menghasilkan idea dan reka bentuk yang unik.', 'Creating unique ideas and designs.', 'Pemikiran Kreatif', 'Creative Thinking'],
    [E, 'Menggunakan alatan dan memahami cara sesuatu mesin berfungsi.', 'Using tools and understanding how machines work.', 'Kecenderungan Mekanikal', 'Mechanical Aptitude'],
    [H, 'Memerhati perubahan dan merekod hasil dengan teliti.', 'Observing changes and recording results carefully.', 'Ketelitian', 'Attention to Detail']
  ]],
  ['Apakah jenis tugasan yang paling anda suka lakukan?', 'What type of tasks do you enjoy doing the most?', [
    [T, 'Menganalisis data atau membina sistem digital.', 'Analyzing data or developing digital systems.'],
    [H, 'Membuat eksperimen atau kajian saintifik.', 'Conducting experiments or scientific research.'],
    [E, 'Membina produk atau bekerja dengan mesin.', 'Building products or working with machines.'],
    [B, 'Merancang perniagaan atau mengurus organisasi.', 'Planning a business or managing an organization.'],
    [C, 'Mencipta visual, animasi atau reka bentuk.', 'Creating visuals, animations, or designs.'],
    [S, 'Mengajar, membimbing atau berinteraksi dengan masyarakat.', 'Teaching, guiding, or interacting with communities.']
  ]],
  ['Apakah persekitaran pekerjaan yang paling menarik minat anda?', 'Which working environment interests you the most?', [
    [T, 'Syarikat teknologi atau pembangunan perisian.', 'Technology or software development company.'],
    [H, 'Hospital, makmal atau pusat penyelidikan kesihatan.', 'Hospital, laboratory, or health research center.'],
    [E, 'Bengkel kejuruteraan, kilang atau tapak pembinaan.', 'Engineering workshop, factory, or construction site.'],
    [B, 'Pejabat korporat, bank atau syarikat perniagaan.', 'Corporate office, bank, or business company.'],
    [C, 'Studio reka bentuk, animasi atau produksi media.', 'Design, animation, or media production studio.'],
    [S, 'Sekolah, pusat kaunseling atau organisasi masyarakat.', 'School, counseling center, or community organization.']
  ]],
  ['Jika diberi peluang mempelajari kemahiran baharu, apakah yang paling anda ingin pelajari?', 'If you had the opportunity to learn new skills, which would you choose?', [
    [T, 'Programming, Artificial Intelligence atau Cybersecurity.', 'Programming, Artificial Intelligence, or Cybersecurity.'],
    [H, 'Perubatan, Bioteknologi atau Sains Kesihatan.', 'Medicine, Biotechnology, or Health Sciences.'],
    [E, 'Robotik, Elektronik atau Teknologi Kejuruteraan.', 'Robotics, Electronics, or Engineering Technology.'],
    [B, 'Keusahawanan, Kewangan atau Pengurusan.', 'Entrepreneurship, Finance, or Management.'],
    [C, 'Graphic Design, Animation atau Multimedia.', 'Graphic Design, Animation, or Multimedia.'],
    [S, 'Pengajaran, Psikologi atau Komunikasi.', 'Teaching, Psychology, or Communication.']
  ]]
];
export const QUESTIONS = rows.map(([bm, en, options], i) => ({
  id: `Q${i + 1}`, section: i < 3 ? 'A' : i < 7 ? 'B' : 'C', text: bilingual(bm, en),
  options: options.map(([category, bm, en, skillBm, skillEn], j) => ({
    id: `Q${i + 1}_${'ABCDEF'[j]}`, letter: 'ABCDEF'[j], category, text: bilingual(bm, en),
    ...(skillEn ? { skill: { id: skillEn.toUpperCase().replaceAll(/[^A-Z0-9]+/g, '_'), text: bilingual(skillBm, skillEn) } } : {})
  }))
}));
