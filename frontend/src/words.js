/* 서버가 주는 선택지와 이름은 한국어 값 그대로 보내고, 베트남어 화면에서는 뜻만 바꿔 보여 준다 */
const VI = {
  '베트남어': 'Tiếng Việt', '한국어': 'Tiếng Hàn', '중국어': 'Tiếng Trung', '영어': 'Tiếng Anh', '일본어': 'Tiếng Nhật', '러시아어': 'Tiếng Nga', '말레이어': 'Tiếng Mã Lai',
  '4년제 졸업 예정': 'Sắp tốt nghiệp đại học (4 năm)', '4년제 졸업': 'Đã tốt nghiệp đại học (4 năm)', '전문학사 졸업 예정': 'Sắp tốt nghiệp cao đẳng', '전문학사 졸업': 'Đã tốt nghiệp cao đẳng', '석사 이상': 'Thạc sĩ trở lên',
  '마케팅': 'Marketing', '사무·인사': 'Văn phòng · Nhân sự', '판매·상담': 'Bán hàng · Tư vấn', '통역': 'Phiên dịch', 'IT': 'IT', '기술·설계': 'Kỹ thuật · Thiết kế', '생산': 'Sản xuất', '교육': 'Giáo dục',
  '내 조건': 'Thông tin của tôi', '공고': 'Tin tuyển dụng', '지원 동기': 'Lý do ứng tuyển', '관련 경험': 'Kinh nghiệm liên quan', '입사 후 할 일': 'Việc muốn làm sau khi vào công ty', '경험': 'Kinh nghiệm'
};
export const word = (ui, x) => (ui === 'vi' && VI[x]) || x;
export const label = (ui, l) => (ui !== 'vi' ? l : VI[l] || l.replace(/^내 답변 (\d+)$/, 'Câu trả lời $1').replace(/^문항 (\d+)$/, 'Câu hỏi $1'));
/* 오류 코드별 베트남어. 한국어 화면은 서버가 준 message를 그대로 쓴다 */
export const ERR_VI = {
  bad_request: 'Thông tin gửi đi chưa đúng. Hãy kiểm tra lại rồi thử lại.',
  no_consent: 'Bạn cần đồng ý gửi thông tin cho AI trước.',
  private_info: 'Câu trả lời có vẻ chứa số điện thoại, email hoặc số đăng ký người nước ngoài. Hãy xóa phần đó rồi gửi lại.',
  ai_busy: 'Hiện có nhiều người đang dùng AI. Hãy thử lại sau ít phút.',
  ai_limit: 'Hôm nay đã dùng hết lượt AI. Hãy quay lại vào ngày mai.',
  ai_failed: 'AI chưa trả lời được. Hãy thử lại.',
  server_error: 'Máy chủ đang gặp sự cố. Hãy thử lại.',
  network: 'Không kết nối được với máy chủ. Hãy kiểm tra mạng rồi thử lại.'
};
export const RETRY = new Set(['ai_busy', 'ai_failed', 'server_error', 'network']);
export const STEPS = [['조건', 'Thông tin'], ['대화', 'Kể chuyện'], ['확인', 'Xác nhận'], ['공고', 'Việc làm'], ['서류', 'Hồ sơ']];
/* 화면 → 단계 칸. 시작 화면은 단계가 없다 */
export const STEP_OF = { start: -1, profile: 0, chat: 1, experience: 2, jobs: 3, fit: 4, documents: 4 };
export const STATUS = { ok: ['근거 있음', 'Có căn cứ'], ask: ['직접 확인', 'Cần bạn xác nhận'], bad: ['근거 없음', 'Không có căn cứ'], mine: ['내가 확인함', 'Tôi đã xác nhận'], edited: ['고친 문장', 'Đã sửa'] };
export const LEVEL = { have: ['ok', '있음', 'Đã có'], near: ['ask', '비슷함', 'Gần giống'], none: ['bad', '아직 없음', 'Chưa có'] };
