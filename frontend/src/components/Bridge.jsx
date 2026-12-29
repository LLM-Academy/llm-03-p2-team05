/* 광안대교 그림(시작 화면) */
const hangers = Array.from({ length: 44 }, (_, i) => `M${20 + i * 36} 236V258`).join('');
export const Bridge = () => <svg viewBox="0 0 1440 440" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#3f7df2" /><stop offset="1" stopColor="#1457e6" /></linearGradient></defs>
  <circle cx="1010" cy="150" r="62" fill="#ff7a59" />
  <path d="M0 270C120 180 250 170 370 232C480 160 640 170 740 236C900 160 1040 180 1160 236C1270 180 1370 190 1440 220V300H0Z" fill="#9dbdf3" />
  <path d="M60 290V150h34v140zM104 290V108h30v182zM144 290V180h38v110zM1210 290V120h32v170zM1252 290V74h36v216zM1298 290V140h30v150zM1338 290V170h42v120z" fill="#7ea6ea" />
  <rect y="286" width="1440" height="154" fill="url(#sea)" />
  <path d="M-130 80Q100 330 330 80Q560 330 790 80Q1020 330 1250 80Q1480 330 1710 80" fill="none" stroke="#fff" strokeWidth="6" />
  <path d={hangers} stroke="#fff" strokeWidth="2" /><path d="M0 256h1440v14H0z" fill="#fff" /><path d="M0 270h1440v6H0z" fill="#b9cdf2" />
  {[330, 790, 1250].map(x => <g key={x}><path d={`M${x - 15} 66h9v268h-9zM${x + 6} 66h9v268h-9zM${x - 15} 104h30v8h-30zM${x - 15} 170h30v8h-30z`} fill="#fff" /><path d={`M${x - 30} 328h60v16h-60z`} fill="#dbe7ff" /></g>)}
  <path d="M930 316h160M950 332h120M972 348h76" stroke="#ffb19c" strokeWidth="5" strokeLinecap="round" />
  <path d="M0 392Q90 370 180 392T360 392T540 392T720 392T900 392T1080 392T1260 392T1440 392V440H0Z" fill="#0f49c8" />
</svg>;
