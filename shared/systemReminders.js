// The server owns trigger keys. Never take a link or a system type from form input.
export const systemReminders={
  CAREER_ASSESSMENT:{
    category:'CAREER',to:'/student/career-assessment',
    title:['Lengkapkan Penilaian Kerjaya','Complete Your Career Assessment'],
    description:['Anda belum melengkapkan Penilaian Kerjaya. Lengkapkannya untuk meneroka laluan pendidikan yang sepadan dengan minat anda.',
      "You haven't completed your Career Assessment yet. Complete it to discover education pathways matching your interests."]
  },
  ACADEMIC_PROFILE:{
    category:'ACADEMIC',to:'/student/academic-results',
    title:['Lengkapkan profil akademik','Complete Your Academic Profile'],
    description:['Lengkapkan profil dan keputusan akademik anda untuk membantu perancangan pendidikan.',
      'Complete your academic profile and academic results to improve your education planning experience.']
  },
  GENERATE_ROADMAP:{
    category:'ROADMAP',to:'/student/roadmap',
    title:['Jana peta laluan pendidikan','Generate Your Education Roadmap'],
    description:['Penilaian Kerjaya anda selesai. Jana peta laluan pendidikan untuk meneroka pilihan yang sesuai.',
      'Your Career Assessment is complete. Generate your Education Roadmap to explore suitable education pathways.']
  },
  REVIEW_ROADMAP:{
    category:'ROADMAP',to:'/student/roadmap',
    title:['Semak semula peta laluan pendidikan','Review Your Updated Roadmap'],
    description:['Keputusan akademik anda telah dikemas kini. Semak peta laluan pendidikan untuk melihat cadangan program terkini.',
      'Your academic results have been updated. Review your Education Roadmap to check your latest programme recommendations.']
  }
};

export function reminderContent(row,t){
  const system=systemReminders[row.systemType];
  return system ? {...row,title:t(...system.title),description:t(...system.description),to:system.to}
    : {...row,to:'/student/reminders?id='+row.id};
}
