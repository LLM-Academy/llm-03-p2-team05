/* 이 공고에서 헷갈리는 표현 풀어 보기 — 공고에 실제로 적힌 말만 보고 풀어 주는 규칙.
   AI를 부르지 않고 문자열만 대조한다. 공고에 없는 내용은 절대 지어내지 않는다.
   - 지금 서버가 보내 주는 칸: salary(급여), employment(고용 형태), deadline(마감일), documents(제출 서류),
     benefits(복리 후생), process(채용 절차), workDays(근무 요일·시간), career, degree, korean, visas, duties …
     (benefits·process·workDays는 공고 표의 '복리 후생'·'채용 절차'·'근무 요일·시간' 칸에서 온다)
   맞는 규칙이 없는 묶음은 보여 주지 않고, 한 묶음에 최대 3개, 묶음도 최대 3개까지만 보여 준다. */

const MAX_ITEMS = 3, MAX_GROUPS = 3;

/* '안 적혀 있음'은 값이 없는 것으로 본다(서버가 비워 보내는 것과 같게) */
const str = v => {
  const s = v == null ? '' : Array.isArray(v) ? v.filter(Boolean).join(' ') : String(v);
  return /^안 적혀 있음$/.test(s.trim()) ? '' : s;
};

export function termsFields(job = {}) {
  return {
    pay: str(job.salary ?? job.pay),
    type: str(job.employment ?? job.type),
    deadline: job.untilFilled ? '채용 시 마감' : str(job.deadline),
    docs: str(job.documents ?? job.docs),
    benefits: str(job.benefits ?? job.welfare),
    process: str(job.process ?? job.hiringProcess),
    work: str(job.workDays ?? job.workHours ?? job.schedule ?? job.hours),
    career: str(job.career),
    degree: str(job.degree),
    duties: str(job.duties),
    korean: str(job.korean),
    visas: str(job.visas) + (job.moreVisas ? ' 외' : ''),
  };
}

const has = (re, ...vals) => vals.some(v => re.test(v || ''));

export const TERM_GROUPS = [
  {
    id: 'contract',
    title: { ko: '수습 · 전환 · 계약 · 급여', vi: 'Thử việc · Chuyển chính thức · Hợp đồng · Lương', zh: '试用 · 转正 · 合同 · 工资', en: 'Probation · conversion · contract · pay' },
    items: [
      {
        id: 'probation', test: f => has(/수습/, f.type, f.process, f.benefits),
        ko: '수습 기간에는 급여가 다르거나 최저임금만 받을 수 있어요. 기간과 급여를 물어보세요.',
        vi: 'Trong thời gian thử việc, lương có thể thấp hơn hoặc chỉ bằng lương tối thiểu. Hãy hỏi rõ thời gian và mức lương.',
        zh: '试用期的工资可能更低，或只按最低工资发。要问清试用期多久、工资多少。',
        en: 'During probation, pay may be lower or only the minimum wage. Ask about the length and pay.',
      },
      {
        id: 'convert', test: f => has(/전환/, f.type, f.process, f.benefits),
        ko: '정규직 전환 가능은 꼭 된다는 뜻이 아니에요. 전환 조건을 물어보세요.',
        vi: '"Có thể chuyển thành nhân viên chính thức" không có nghĩa là chắc chắn. Hãy hỏi điều kiện chuyển tiếp.',
        zh: '“可转正”不代表一定能转正，要问清转正条件。',
        en: '"Can convert to full-time" does not mean it is guaranteed. Ask about the conditions.',
      },
      {
        id: 'contract', test: f => has(/계약직/, f.type),
        ko: '계약직은 정해진 기간만 일하는 자리예요. 계약 기간과 다시 계약할 수 있는지 물어보세요.',
        vi: 'Nhân viên hợp đồng chỉ làm trong thời hạn nhất định. Hãy hỏi thời hạn hợp đồng và có được ký lại không.',
        zh: '合同工只在规定的期限内工作。要问清合同期限和能不能续约。',
        en: 'A contract job lasts only for a set period. Ask how long the contract is and whether it can be renewed.',
      },
      {
        id: 'intern', test: f => has(/인턴/, f.type),
        ko: '인턴은 보통 몇 달 동안 일해 보는 기간이에요. 기간과 정규직 전환이 있는지 확인하세요.',
        vi: 'Thực tập sinh thường làm thử vài tháng. Hãy xem thời gian thực tập và có chuyển chính thức không.',
        zh: '实习生通常先工作几个月。要确认实习多长、能不能转正。',
        en: 'An internship is usually a few months of trying the job. Check the length and whether it leads to a full-time role.',
      },
      {
        id: 'parttime', test: f => has(/아르바이트|알바/, f.type),
        ko: '아르바이트는 정해진 시간만 일해요. 일주일에 며칠, 하루 몇 시간인지 확인하세요.',
        vi: 'Làm thêm chỉ làm theo giờ đã định. Hãy xem mỗi tuần làm mấy ngày, mỗi ngày mấy giờ.',
        zh: '兼职只按排好的时间上班。要确认一周几天、一天几小时。',
        en: 'Part-time work is only for set hours. Check how many days a week and hours a day.',
      },
      {
        id: 'pay_rule', test: f => has(/회사\s*내규|면접\s*후\s*결정|협의/, f.pay),
        ko: '급여가 "회사 내규"면 정해진 금액이 없어요. 면접에서 월급 범위를 꼭 물어보세요.',
        vi: 'Lương ghi "theo quy định công ty" là chưa có con số cụ thể. Hãy hỏi rõ khoảng lương khi phỏng vấn.',
        zh: '工资写“按公司规定”就是没有具体数字。面试时一定要问工资范围。',
        en: 'If pay says "company policy", there is no set number. Be sure to ask the salary range at the interview.',
      },
      {
        id: 'pay_missing', test: f => !f.pay.trim(),
        ko: '급여가 안 적혀 있어요. 면접에서 월급과 복리후생을 꼭 물어보세요.',
        vi: 'Tin không ghi lương. Hãy hỏi rõ tiền lương và phúc lợi khi phỏng vấn.',
        zh: '招聘里没写工资。面试时一定要问工资和福利。',
        en: 'Pay is not listed. Be sure to ask about salary and benefits at the interview.',
      },
      {
        id: 'pay_hourly', test: f => has(/시급/, f.pay),
        ko: '시급으로 적혀 있어요. 한 달에 얼마나 받는지는 일하는 시간에 따라 달라요.',
        vi: 'Lương ghi theo giờ. Mỗi tháng nhận bao nhiêu sẽ tùy số giờ làm việc.',
        zh: '工资是按小时写的。一个月能拿多少要看工作多少小时。',
        en: 'Pay is listed per hour. Monthly pay depends on how many hours you work.',
      },
      {
        id: 'pay_monthly', test: f => has(/월급/, f.pay),
        ko: '월급은 세금을 떼기 전 금액일 수 있어요. 실제로 받는 돈을 물어보세요.',
        vi: 'Lương tháng có thể là số tiền trước khi trừ thuế. Hãy hỏi số tiền thực nhận.',
        zh: '月薪可能是扣税前金额。要问实际到手多少钱。',
        en: 'Monthly pay may be before tax. Ask how much you will actually receive.',
      },
      {
        id: 'pay_annual', test: f => !!f.pay.trim() && !has(/시급|월급/, f.pay) && has(/만원|원/, f.pay),
        ko: '연봉은 세금을 떼기 전 금액이에요. 한 달에 실제로 받는 돈을 물어보세요.',
        vi: 'Lương năm là số tiền trước khi trừ thuế. Hãy hỏi số tiền thực nhận mỗi tháng.',
        zh: '年薪是扣税前的金额。要问每个月实际到手多少。',
        en: 'The yearly salary is before tax. Ask how much you will actually receive each month.',
      },
      {
        id: 'meal', test: f => has(/식대\s*포함|식사\s*포함/, f.pay, f.benefits),
        ko: '식대가 포함되어 있으면 따로 나오지 않아요. 실제 받는 돈을 확인하세요.',
        vi: 'Nếu tiền ăn đã gồm trong lương thì sẽ không được trả riêng. Hãy xem số tiền thực nhận.',
        zh: '如果餐费包含在工资里，就不会另外发。要确认实际到手的钱。',
        en: 'If meals are included in pay, they are not paid separately. Check the amount you actually get.',
      },
      {
        id: 'incentive', test: f => has(/인센티브/, f.pay, f.benefits, f.duties),
        ko: '인센티브는 성과에 따라 받는 돈이라 매달 받는 급여가 아니에요.',
        vi: 'Tiền thưởng nóng là khoản nhận theo kết quả, không phải lương cố định hằng tháng.',
        zh: '奖金是按业绩发的钱，不是每个月都有的工资。',
        en: 'An incentive is paid based on results, so it is not part of your regular monthly pay.',
      },
    ],
  },
  {
    id: 'insurance',
    title: { ko: '4대보험 · 퇴직금 · 대체 휴무', vi: 'Bảo hiểm 4 loại · Trợ cấp thôi việc · Nghỉ bù', zh: '四大保险 · 退职金 · 补休', en: 'Four insurances · severance · time off in lieu' },
    items: [
      {
        id: 'insurance4', test: f => has(/4대\s*보험/, f.benefits, f.pay, f.duties),
        ko: '4대보험은 월급에서 조금씩 떼는 돈이에요. 아플 때나 일을 그만둘 때 도움이 돼요.',
        vi: 'Bảo hiểm 4 loại là khoản trừ nhỏ từ lương. Nó giúp bạn khi ốm đau hoặc khi nghỉ việc.',
        zh: '四大保险是每个月从工资里扣一点。生病或离职时能帮上忙。',
        en: 'The four insurances are small deductions from your pay. They help when you are sick or leave the job.',
      },
      {
        id: 'severance', test: f => has(/퇴직/, f.benefits, f.pay),
        ko: '1년 이상 일하고 그만두면 퇴직금을 받아요. 일한 기간에 따라 금액이 달라요.',
        vi: 'Làm đủ 1 năm trở lên rồi nghỉ thì được nhận trợ cấp thôi việc. Số tiền tùy thời gian làm việc.',
        zh: '工作满一年以上再离职，就能拿到退职金。金额按工作期间算。',
        en: 'Work a year or more and leave, and you get severance pay. The amount depends on how long you worked.',
      },
      {
        id: 'compday', test: f => has(/대체\s*휴무/, f.benefits, f.work),
        ko: '주말이나 공휴일에 일한 대신 평일에 쉬는 날이에요. 쉬는 날을 꼭 확인하세요.',
        vi: 'Đây là ngày nghỉ bù vào ngày thường khi bạn làm cuối tuần hoặc ngày lễ. Hãy xem rõ ngày nghỉ.',
        zh: '周末或节假日上班后改在平日补休。要确认补休是哪天。',
        en: 'You get a weekday off instead of working a weekend or holiday. Check which day you get off.',
      },
      {
        id: 'annual', test: f => has(/연차/, f.benefits),
        ko: '연차는 일한 만큼 받는 쉬는 날이에요. 며칠인지 확인하세요.',
        vi: 'Phép năm là ngày nghỉ bạn được hưởng theo thời gian làm việc. Hãy xem được mấy ngày.',
        zh: '年假是按工作年限给的带薪休息日。要确认有几天。',
        en: 'Annual leave is paid time off based on how long you have worked. Check how many days you get.',
      },
    ],
  },
  {
    id: 'apply',
    title: { ko: '제출 · 마감 · 면접 주의', vi: 'Nộp hồ sơ · Hạn cuối · Lưu ý phỏng vấn', zh: '提交 · 截止 · 面试注意', en: 'Submission · deadline · interview notes' },
    items: [
      {
        id: 'deadline_filled', test: f => f.deadline === '채용 시 마감',
        ko: '"채용 시 마감"은 사람을 뽑으면 바로 닫는다는 뜻이에요. 걸린 날짜까지 기다리지 말고 먼저 지원하세요.',
        vi: '"채용 시 마감" nghĩa là tuyển được người thì đóng ngay. Đừng đợi đến ngày ghi trong tin, hãy nộp sớm.',
        zh: '“채용 시 마감”是指招到人就马上结束。不要等到页面上的日期，请尽早投递。',
        en: '"채용 시 마감" means the job closes as soon as someone is hired. Apply early instead of waiting for the listed date.',
      },
      {
        id: 'deadline_always', test: f => has(/상시/, f.deadline),
        ko: '상시 채용은 정한 마감일이 없어요. 자리가 차면 갑자기 끝날 수 있어요.',
        vi: 'Tuyển dụng quanh năm không có hạn cuối cố định. Hết chỗ thì có thể dừng bất ngờ.',
        zh: '常年招聘没有固定截止日。招满了可能随时结束。',
        en: '"Always open" has no set deadline. It can close suddenly once the spot is filled.',
      },
      {
        id: 'deadline_missing', test: f => !f.deadline.trim(),
        ko: '마감일이 안 적혀 있어요. 회사에 언제까지인지 물어보세요.',
        vi: 'Tin không ghi hạn nộp. Hãy hỏi công ty nộp đến khi nào.',
        zh: '招聘没写截止日期。要问公司到什么时候为止。',
        en: 'No deadline is listed. Ask the company how long they are accepting applications.',
      },
      {
        id: 'own_form', test: f => has(/전용\s*양식|회사\s*양식|지원\s*양식/, f.docs),
        ko: '회사가 정한 양식으로 써야 해요. 회사 홈페이지에서 양식을 먼저 받으세요.',
        vi: 'Bạn phải viết theo mẫu của công ty. Hãy tải mẫu từ trang của công ty trước.',
        zh: '必须用公司规定的表格。先去公司网站把表格下载下来。',
        en: "You must use the company's own form. Download it from the company website first.",
      },
      {
        id: 'career_desc', test: f => has(/경력기술서/, f.docs),
        ko: '경력기술서는 지금까지 한 일을 자세히 적는 문서예요. 이력서보다 길게 써요.',
        vi: 'Bản mô tả kinh nghiệm là văn bản ghi chi tiết những việc bạn đã làm. Dài hơn sơ yếu lý lịch.',
        zh: '工作经历说明是详细写下做过哪些事的文档，比简历更长。',
        en: 'A career description details the work you have done. It is longer than a resume.',
      },
      {
        id: 'portfolio', test: f => has(/포트폴리오/, f.docs),
        ko: '포트폴리오는 내가 만든 결과물을 모아 보여 주는 거예요. 회사 일과 비슷한 것을 넣으세요.',
        vi: 'Portfolio là tập hợp sản phẩm bạn đã làm để cho xem. Hãy để những thứ gần với công việc.',
        zh: '作品集是把你做过的成果集中展示。放和公司工作相近的内容就好。',
        en: 'A portfolio is a collection of work you have made. Put in pieces close to the job.',
      },
      {
        id: 'topik_score', test: f => has(/TOPIK\s*성적/i, f.docs),
        ko: 'TOPIK 성적표는 TOPIK 홈페이지에서 바로 출력할 수 있어요. 유효기간을 확인하세요.',
        vi: 'Phiếu điểm TOPIK có thể in ngay trên trang TOPIK. Hãy xem còn trong thời hạn không.',
        zh: 'TOPIK成绩单可以在TOPIK官网直接打印。要确认还在有效期内。',
        en: 'You can print a TOPIK score report straight from the TOPIK website. Check it is still valid.',
      },
      {
        id: 'translation_sample', test: f => has(/번역\s*샘플|번역\s*시험/, f.docs, f.process),
        ko: '번역 샘플은 내가 직접 번역한 예시예요. 지원하는 나라 말로 몇 문장만 준비해도 돼요.',
        vi: 'Bản dịch mẫu là ví dụ do chính bạn dịch. Chỉ cần chuẩn bị vài câu bằng ngôn ngữ bạn muốn ứng tuyển.',
        zh: '翻译样本是自己翻译的示例。用你想去的国家语言准备几句也可以。',
        en: 'A translation sample is an example you translated yourself. A few sentences in the target language is enough.',
      },
      {
        id: 'degree_proof', test: f => has(/학위증명서/, f.docs),
        ko: '학위증명서는 학교를 졸업했다는 증명이에요. 졸업 예정이면 다른 서류를 물어보세요.',
        vi: 'Giấy chứng nhận tốt nghiệp chứng minh bạn đã tốt nghiệp. Nếu sắp tốt nghiệp hãy hỏi giấy tờ khác.',
        zh: '学位证明是证明你已经毕业的材料。还没毕业的话要问能不能交别的材料。',
        en: 'A degree certificate proves you graduated. If you have not graduated yet, ask what else works.',
      },
      {
        id: 'transcript', test: f => has(/성적증명서/, f.docs),
        ko: '성적증명서는 학교에서 발급받는 성적표예요. 학교 홈페이지에서 뗄 수 있어요.',
        vi: 'Bảng điểm do trường cấp. Bạn có thể xin trên trang của trường.',
        zh: '成绩证明是学校开具的成绩单，可以在学校网站上申请。',
        en: 'A transcript is the grade sheet issued by your school. You can get it from the school website.',
      },
      {
        id: 'cert_copy', test: f => has(/자격증\s*사본/, f.docs),
        ko: '자격증 사본은 자격증 앞뒤를 찍어서 내는 거예요.',
        vi: 'Bản sao chứng chỉ là ảnh chụp hai mặt chứng chỉ bạn nộp kèm.',
        zh: '证书副本就是把证书正反面拍下来提交。',
        en: 'A certificate copy means photographing both sides of your certificate.',
      },
      {
        id: 'email_contact', test: f => has(/이메일/, f.process, f.docs),
        ko: '연락을 이메일로 주고받을 수 있어요. 메일을 매일 확인하고 답장을 빨리 보내세요.',
        vi: 'Có thể trao đổi qua email. Hãy kiểm tra thư mỗi ngày và trả lời sớm.',
        zh: '可能会用邮件联系。要每天查看邮件并尽快回复。',
        en: 'You may be contacted by email. Check your email daily and reply quickly.',
      },
      {
        id: 'phone_contact', test: f => has(/전화/, f.process),
        ko: '면접이나 연락이 전화로 올 수 있어요. 한국어로 걸려올 수 있으니 받아 두세요.',
        vi: 'Phỏng vấn hoặc liên lạc có thể qua điện thoại. Có thể gọi bằng tiếng Hàn nên hãy nghe máy.',
        zh: '面试或联系可能通过电话打来，也可能说韩语，记得接听。',
        en: 'Interviews or calls may come by phone. They may speak Korean, so pick up.',
      },
      {
        id: 'practical_test', test: f => has(/실기|데모|과제|시험/, f.process),
        ko: '실기나 과제가 있어요. 무엇을 준비해야 하는지 미리 물어보세요.',
        vi: 'Có phần thi thực hành hoặc bài tập. Hãy hỏi trước cần chuẩn bị gì.',
        zh: '会有实操或作业考核。提前问清楚要准备什么。',
        en: 'There is a practical test or assignment. Ask ahead what you need to prepare.',
      },
      {
        id: 'shift', test: f => has(/교대|야간|주말/, f.work, f.type),
        ko: '교대나 야간, 주말 근무가 있을 수 있어요. 일하는 시간과 쉬는 날을 확인하세요.',
        vi: 'Có thể có làm ca, làm đêm hoặc cuối tuần. Hãy xem giờ làm và ngày nghỉ.',
        zh: '可能有轮班、夜班或周末上班。要确认工作时间和休息日。',
        en: 'There may be shifts, night work, or weekends. Check the hours and days off.',
      },
      /* 사진을 넣으라고 한 공고. 실제 공고 조사본의 "얼굴 사진 포함" 같은 문구를 본다 */
      {
        id: 'photo', test: f => has(/얼굴\s*사진|증명\s*사진|사진\s*(?:포함|부착|첨부)/, f.docs),
        ko: '이력서에 얼굴 사진을 넣으라고 했어요. 꼭 필요한 사진인지 회사에 물어보고, 넣기 싫으면 빼도 되는지 확인하세요.',
        vi: 'Tin tuyển dụng yêu cầu gắn ảnh mặt vào sơ yếu lý lịch. Hãy hỏi công ty xem ảnh có bắt buộc không và có thể bỏ ảnh nếu bạn không muốn không.',
        zh: '招聘要求简历贴本人照片。请问清照片是否必须，不想贴的话能不能不放。',
        en: 'The job post asks for a face photo on your resume. Ask the company whether the photo is required and whether you can leave it out.',
      },
      /* 가장 흔한 '필수 서류' 안내는 맨 뒤에 둔다. 더 구체적인 규칙이 먼저 보이게 */
      {
        id: 'docs_required', test: f => has(/\(필수\)|필수/, f.docs),
        ko: '필수라고 적힌 서류는 빠지면 안 돼요. 선택 서류는 있으면 더 좋아요.',
        vi: 'Giấy tờ ghi "bắt buộc" thì không được thiếu. Giấy "tùy chọn" có thì càng tốt.',
        zh: '写着“必需”的材料不能少。选交的材料有会更好。',
        en: 'Anything marked required must be included. Optional documents help if you have them.',
      },
    ],
  },
];

/* 공고 하나에서 맞는 규칙만 골라 돌려준다. 공고에 근거가 있는 묶음/항목만 남는다 */
export function explainTerms(job) {
  const f = termsFields(job);
  /* 공고에 읽을 내용이 하나도 없으면 아무것도 풀어 줄 수 없다(토글 자체를 숨긴다) */
  if (!Object.values(f).some(v => String(v).trim())) return [];
  return TERM_GROUPS
    .map(g => ({
      id: g.id, title: g.title,
      items: g.items.filter(it => { try { return !!it.test(f); } catch { return false; } })
        .slice(0, MAX_ITEMS)
        .map(({ id, ko, vi, zh, en }) => ({ id, ko, vi, zh, en })),
    }))
    .filter(g => g.items.length > 0)
    .slice(0, MAX_GROUPS);
}
