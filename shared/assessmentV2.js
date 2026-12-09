// Owner-supplied V2 questionnaire. V1 definitions and IDs remain untouched.
export const V2_VERSION='career-interest-five-fields-v2';
export const V2_FIELDS=['COMPUTING','ICT','BUSINESS_STUDIES','ACCOUNTING','ENGINEERING'];
export const LIKERT_OPTIONS=[
 {value:1,text:{en:'Strongly Disagree',bm:'Sangat Tidak Setuju'}},
 {value:2,text:{en:'Disagree',bm:'Tidak Setuju'}},
 {value:3,text:{en:'Neutral',bm:'Neutral'}},
 {value:4,text:{en:'Agree',bm:'Setuju'}},
 {value:5,text:{en:'Strongly Agree',bm:'Sangat Setuju'}}
];
const text=[
 ['I enjoy creating applications, websites, or computer programs.','Saya suka menghasilkan aplikasi, laman web atau program komputer.'],
 ['I like solving problems using coding and logical thinking.','Saya suka menyelesaikan masalah menggunakan pengekodan dan pemikiran logik.'],
 ['I am interested in learning how software and digital applications are developed.','Saya berminat untuk mempelajari cara perisian dan aplikasi digital dibangunkan.'],
 ['I enjoy identifying and fixing problems with computers or internet connections.','Saya suka mengenal pasti dan membaiki masalah komputer atau sambungan internet.'],
 ['I am interested in how computer networks and connected devices work.','Saya berminat untuk mengetahui cara rangkaian komputer dan peranti yang saling bersambung berfungsi.'],
 ['I like setting up, configuring, and managing computer systems.','Saya suka memasang, menetapkan konfigurasi dan mengurus sistem komputer.'],
 ['I enjoy planning ideas for selling products or providing services.','Saya suka merancang idea untuk menjual produk atau menyediakan perkhidmatan.'],
 ['I like organising activities and making decisions with a team.','Saya suka mengatur aktiviti dan membuat keputusan bersama pasukan.'],
 ['I am interested in understanding how businesses attract customers and grow.','Saya berminat untuk memahami cara perniagaan menarik pelanggan dan berkembang.'],
 ['I enjoy organising numbers and checking calculations for accuracy.','Saya suka menyusun maklumat berangka dan menyemak ketepatan pengiraan.'],
 ['I am interested in tracking income, expenses, and savings.','Saya berminat untuk menjejaki pendapatan, perbelanjaan dan simpanan.'],
 ['I like analysing financial records to identify mistakes or differences.','Saya suka menganalisis rekod kewangan untuk mengenal pasti kesilapan atau perbezaan.'],
 ['I am curious about how machines, structures, or electronic devices work.','Saya ingin tahu cara mesin, struktur atau peranti elektronik berfungsi.'],
 ['I enjoy designing or building things to solve practical problems.','Saya suka mereka bentuk atau membina sesuatu untuk menyelesaikan masalah praktikal.'],
 ['I am interested in using Mathematics and Science to understand real-world problems.','Saya berminat menggunakan Matematik dan Sains untuk memahami masalah dunia sebenar.']
];
export const V2_QUESTIONS=text.map(([en,bm],i)=>({id:`V2_Q${i+1}`,field:V2_FIELDS[Math.floor(i/3)],text:{en,bm}}));
export const V2_THEMES={
 COMPUTING:{en:'Creating software and solving problems through coding and logic.',bm:'Menghasilkan perisian dan menyelesaikan masalah melalui pengekodan serta logik.'},
 ICT:{en:'Understanding, setting up and troubleshooting computer systems and networks.',bm:'Memahami, menyediakan dan menyelesaikan masalah sistem serta rangkaian komputer.'},
 BUSINESS_STUDIES:{en:'Planning services, working with teams and understanding customers.',bm:'Merancang perkhidmatan, bekerjasama dalam pasukan dan memahami pelanggan.'},
 ACCOUNTING:{en:'Organising financial information and checking numbers carefully.',bm:'Menyusun maklumat kewangan dan menyemak angka dengan teliti.'},
 ENGINEERING:{en:'Understanding and designing practical systems using Mathematics and Science.',bm:'Memahami dan mereka bentuk sistem praktikal menggunakan Matematik dan Sains.'}
};
export const validLikert=value=>Number.isInteger(value)&&value>=1&&value<=5;
