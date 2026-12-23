import { scopeName, ACTIVE_STUDENT_FIELDS } from '../shared/studentScope.js';
import { V2_VERSION } from '../shared/assessmentV2.js';

// Neutral educational orientation facts only. No suitability percentages,
// no winner selection, and no reference to any recommendation algorithm.
const PROFILES = {
  MATRICULATION: {
    bm: {
      strengths: 'Laluan akademik yang lebih singkat dan berstruktur ke program ijazah sarjana muda universiti awam.',
      weaknesses: 'Asas akademik yang luas dan pilihan pengkhususan bidang lebih terhad berbanding diploma.',
      challenges: 'Beban pembelajaran intensif dengan peperiksaan serta penilaian berterusan yang pantas.',
      note: 'Program KPM (bukan sijil kerja kendiri); semak syarat penempatan dan aliran.'
    },
    en: {
      strengths: 'Shorter, structured academic route toward public university bachelor degrees.',
      weaknesses: 'Broad academic foundation with fewer specialised technical modules than a diploma.',
      challenges: 'Intensive academic workload with fast-paced coursework and exams.',
      note: 'KPM pre-university programme; check placement rules and available streams.'
    }
  },
  DIPLOMA: {
    bm: {
      strengths: 'Pembelajaran praktikal dan khusus dalam bidang tertentu serta boleh digunakan terus untuk kerjaya peringkat permulaan.',
      weaknesses: 'Tempoh laluan keseluruhan lebih panjang sebelum melangkah ke ijazah sarjana muda.',
      challenges: 'Pengurusan kerja kursus, makmal, latihan industri dan tarikh akhir projek secara konsisten.',
      note: 'Pengecualian kredit ke ijazah tertakluk kepada universiti dan syarat rasmi.'
    },
    en: {
      strengths: 'Practical, specialised learning that also provides a standalone qualification.',
      weaknesses: 'Longer total pathway before completing a bachelor degree.',
      challenges: 'Managing coursework, lab work, industrial training and project deadlines steadily.',
      note: 'Credit transfer to a degree depends on the university and official rules.'
    }
  },
  FOUNDATION: {
    bm: {
      strengths: 'Persediaan fokus mengikut bidang yang ditawarkan terus oleh universiti untuk transisi yang lancar ke ijazah.',
      weaknesses: 'Kelayakan biasanya tertumpu kepada laluan universiti penyedia atau bidang berkaitan sahaja.',
      challenges: 'Tempoh pengajian padat dalam kira-kira satu tahun yang menuntut disiplin belajar sendiri.',
      note: 'Semak sama ada program asasi tersebut diiktiraf oleh universiti sasaran lain.'
    },
    en: {
      strengths: 'Focused field preparation offered directly by a university for smooth degree transition.',
      weaknesses: 'Often oriented mainly toward the offering university or closely related fields.',
      challenges: 'Compact duration of about one year requiring consistent self-directed study.',
      note: 'Check whether the foundation programme is accepted by other target universities.'
    }
  },
  STPM: {
    bm: {
      strengths: 'Sijil prauniversiti kebangsaan yang diiktiraf secara meluas di dalam dan luar negara serta kos yang berpatutan.',
      weaknesses: 'Tempoh lebih panjang daripada Matrikulasi/Asasi dan lebih menekankan peperiksaan teori.',
      challenges: 'Silibus yang mendalam serta keperluan mengimbangi kerja kursus dan peperiksaan setiap penggal.',
      note: 'Terdiri daripada aliran sains dan sains sosial mengikut ketersediaan sekolah.'
    },
    en: {
      strengths: 'Widely recognised national pre-university certificate locally and internationally, with accessible fees.',
      weaknesses: 'Longer than Matriculation or Foundation and more theory- and exam-oriented.',
      challenges: 'In-depth syllabus requiring steady balance between coursework and term exams.',
      note: 'Offered across science and social science streams depending on school availability.'
    }
  },
  A_LEVEL: {
    bm: {
      strengths: 'Kelayakan antarabangsa yang membolehkan pilihan subjek khusus dan diiktiraf universiti global.',
      weaknesses: 'Kos pengajian biasanya lebih tinggi dan kebanyakannya dianjurkan institusi swasta atau tajaan.',
      challenges: 'Peperiksaan antarabangsa yang mencabar dengan fokus kuat pada analisis kendiri.',
      note: 'Semak syarat tajaan dan pemindahan ke universiti tempatan atau luar negara.'
    },
    en: {
      strengths: 'Internationally recognised qualification allowing focused subject choices for global universities.',
      weaknesses: 'Typically higher cost and mainly offered through private institutions or sponsorships.',
      challenges: 'Rigorous international examinations requiring strong independent analytical study.',
      note: 'Check sponsorship criteria and recognition for local or overseas degree entry.'
    }
  },
  PRE_DIPLOMA: {
    bm: {
      strengths: 'Membantu membina semula asas akademik penting sebelum menyambung pengajian ke peringkat diploma.',
      weaknesses: 'Menambah tempoh perancangan keseluruhan sebelum memasuki diploma atau ijazah.',
      challenges: 'Menuntut komitmen konsisten untuk memenuhi syarat minimum mara ke peringkat seterusnya.',
      note: 'Sesuai disemak apabila keputusan asas memerlukan pengukuhan tambahan.'
    },
    en: {
      strengths: 'Helps rebuild core academic foundations before progressing into a diploma programme.',
      weaknesses: 'Adds extra time before reaching diploma and bachelor degree levels.',
      challenges: 'Requires consistent effort to meet progression requirements for the next stage.',
      note: 'Worth reviewing when foundational subjects need extra strengthening.'
    }
  },
  CERTIFICATE: {
    bm: {
      strengths: 'Penekanan kemahiran teknikal dan amali yang boleh membuka laluan kerja awal atau sambungan diploma.',
      weaknesses: 'Biasanya memerlukan langkah tambahan melalui diploma sebelum boleh memohon ijazah.',
      challenges: 'Memerlukan kemahiran tangan yang konsisten, disiplin bengkel dan penyiapan tugasan praktikal.',
      note: 'Semak akreditasi dan laluan penyambungan rasmi ke diploma.'
    },
    en: {
      strengths: 'Hands-on technical skill focus that supports early employment or diploma progression.',
      weaknesses: 'Usually requires a diploma step before applying to bachelor degree programmes.',
      challenges: 'Requires steady practical execution, workshop discipline and project completion.',
      note: 'Check accreditation and official progression routes into diploma programmes.'
    }
  }
};

export function pathwayDisplayName(pathway, language = 'en') {
  const key = pathway?.key;
  const names = {
    STPM: ['STPM / Tingkatan 6', 'STPM'],
    MATRICULATION: ['Matrikulasi', 'Matriculation'],
    FOUNDATION: ['Asasi', 'Foundation'],
    DIPLOMA: ['Diploma', 'Diploma'],
    A_LEVEL: ['A-Level', 'A-Level'],
    PRE_DIPLOMA: ['Pra-Diploma', 'Pre-Diploma'],
    CERTIFICATE: ['Sijil', 'Certificate']
  };
  if (names[key]) return names[key][language === 'bm' ? 0 : 1];
  return pathway?.name || '—';
}

export function buildPathwayAlignment(pathway, careerAssessment, language = 'en', selectedField = null) {
  const bm = language === 'bm';
  const t = (m, e) => bm ? m : e;
  const supported = Array.isArray(pathway?.supportedFields) ? pathway.supportedFields : [];
  const activeField = selectedField && ACTIVE_STUDENT_FIELDS.includes(selectedField) ? selectedField : null;
  const assessed = careerAssessment?.status === 'COMPLETED';
  const isV2 = careerAssessment?.version === V2_VERSION;
  const ties = assessed && Array.isArray(careerAssessment.primaryTies) ? careerAssessment.primaryTies.filter(f => ACTIVE_STUDENT_FIELDS.includes(f)) : [];
  const focusFields = activeField ? [activeField] : ties;

  if (!assessed && !activeField) {
    return t(
      'Lengkapkan Penilaian Kerjaya untuk melihat bagaimana laluan ini berhubung dengan minat anda.',
      'Complete your Career Assessment to see how this pathway connects with your career interests.'
    );
  }
  if (!focusFields.length) {
    return t(
      'Keputusan penilaian terdahulu direkodkan dalam bidang umum. Pilih bidang khusus untuk menyemak pilihan berkaitan.',
      'Your saved assessment records a broad interest area. Choose a specific field to inspect related options.'
    );
  }
  const fieldLabel = focusFields.map(f => scopeName(f, language)).join(' / ');
  const matchingFields = focusFields.filter(f => supported.includes(f));
  const ranking = assessed && Array.isArray(careerAssessment.ranking) ? careerAssessment.ranking : [];
  const topScore = isV2 && focusFields.length === 1
    ? ranking.find(r => r.category === focusFields[0])
    : null;
  const scoreNote = topScore && Number.isFinite(topScore.score)
    ? t(` (Skor minat direkodkan: ${topScore.score}/15)`, ` (Recorded interest score: ${topScore.score}/15)`)
    : '';

  if (pathway?.programmeCount > 0 && matchingFields.length > 0) {
    const matchLabel = matchingFields.map(f => scopeName(f, language)).join(' / ');
    return t(
      `Menyokong persediaan lanjut dalam bidang ${matchLabel}${scoreNote}; ${pathway.programmeCount} program direkodkan dalam katalog semasa.`,
      `Supports further study in ${matchLabel}${scoreNote}; ${pathway.programmeCount} active programme${pathway.programmeCount === 1 ? '' : 's'} recorded in the current catalogue.`
    );
  }
  if (['MATRICULATION', 'STPM', 'A_LEVEL'].includes(pathway?.key)) {
    return t(
      `Laluan prauniversiti am yang boleh menyokong pengajian lanjut ${fieldLabel}${scoreNote}, tertakluk kepada pemilihan aliran dan syarat universiti.`,
      `Broad pre-university route that can lead toward ${fieldLabel} studies${scoreNote}, subject to stream choice and university entry rules.`
    );
  }
  if (pathway?.programmeCount > 0) {
    const avail = supported.map(f => scopeName(f, language)).join(', ');
    return t(
      `Tiada program ${fieldLabel} direkodkan khusus di bawah laluan ini dalam katalog semasa${avail ? ` (bidang tersedia: ${avail})` : ''}. Semak syarat rasmi institusi sebelum memilih.`,
      `No ${fieldLabel}-specific programmes are currently recorded under this route in the catalogue${avail ? ` (available fields: ${avail})` : ''}. Check official institutional listings before deciding.`
    );
  }
  return t(
    `Tiada rekod program khusus bagi ${fieldLabel} dalam katalog semasa. Rujuk maklumat rasmi laluan ini bersama kaunselor sekolah.`,
    `No ${fieldLabel}-specific programme records are stored in the current catalogue. Verify official pathway details with your school counsellor.`
  );
}

export function comparePathwayProfile(pathway, careerAssessment, language = 'en', selectedField = null) {
  const bm = language === 'bm';
  const profile = PROFILES[pathway?.key]?.[bm ? 'bm' : 'en'];
  if (profile) {
    return {
      strengths: profile.strengths,
      weaknesses: profile.weaknesses,
      challenges: profile.challenges,
      alignment: buildPathwayAlignment(pathway, careerAssessment, language, selectedField),
      note: profile.note
    };
  }
  return {
    strengths: pathway?.description || (bm
      ? 'Maklumat terperinci kelebihan laluan ini belum direkodkan dalam katalog.'
      : 'Detailed strength information for this pathway is not yet recorded in the catalogue.'),
    weaknesses: bm
      ? 'Had atau kekurangan khusus belum direkodkan; bincangkan dengan kaunselor sekolah.'
      : 'Specific limitations are not yet recorded; discuss this route with your school counsellor.',
    challenges: bm
      ? 'Keperluan pembelajaran bergantung pada institusi penyedia dan aliran pilihan.'
      : 'Learning demands depend on the offering institution and chosen stream.',
    alignment: buildPathwayAlignment(pathway, careerAssessment, language, selectedField),
    note: bm
      ? 'Rekod laluan daripada pangkalan data EduPath.'
      : 'Pathway record from the EduPath database.'
  };
}
