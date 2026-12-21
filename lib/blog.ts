export type BlogSection = {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type BlogPost = {
  slug: string;
  category: string;
  title: string;
  summary: string;
  publishedAt: string;
  updatedAt: string;
  readingTime: string;
  author: string;
  sections: BlogSection[];
};

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: 'chinh-sach-va-quyen-rieng-tu',
    category: 'Chính sách',
    title: 'Chính sách hoạt động & Quyền riêng tư tại Hyu Premium',
    summary:
      'Thông tin đầy đủ về cách Hyu Premium vận hành thư viện Splash Art, xử lý dữ liệu truy cập, bộ nhớ trình duyệt, bản quyền ghi nguồn (Credit), tích hợp bên thứ ba và quyền của người dùng.',
    publishedAt: '2026-12-21',
    updatedAt: '2026-12-21',
    readingTime: '6 phút đọc',
    author: 'Hyu Premium',
    sections: [
      {
        id: 'pham-vi-va-muc-dich',
        heading: '1. Phạm vi áp dụng và mục đích trang web',
        paragraphs: [
          'Hyu Premium (https://hyupremium.vercel.app) là thư viện trực tuyến lưu trữ, phân loại và trưng bày các tác phẩm Splash Art theo tướng, dòng trang phục và vũ trụ sáng tạo.',
          'Chính sách này áp dụng cho toàn bộ người dùng truy cập trang web công khai, các trang chi tiết tác phẩm, bài viết và các công cụ cộng đồng liên quan do Hyu Premium cung cấp. Khi tiếp tục truy cập và sử dụng trang web, bạn xác nhận đã đọc và đồng ý với các nguyên tắc được nêu dưới đây.'
        ]
      },
      {
        id: 'du-lieu-thu-thap',
        heading: '2. Dữ liệu chúng tôi thu thập và dữ liệu không thu thập',
        paragraphs: [
          'Hyu Premium được thiết kế theo nguyên tắc tối thiểu hóa dữ liệu. Khách truy cập thông thường có thể duyệt toàn bộ thư viện mà không cần đăng ký tài khoản hay cung cấp thông tin cá nhân.',
          'Các loại dữ liệu kỹ thuật có thể phát sinh trong quá trình vận hành gồm:'
        ],
        bullets: [
          'Nhật ký truy cập kỹ thuật (Technical Logs): Hệ thống hạ tầng lưu trữ và phân phối nội dung (Vercel, Cloudflare) có thể tự động ghi nhận địa chỉ IP ẩn danh/tạm thời, loại trình duyệt, thiết bị, thời gian phản hồi và đường dẫn được yêu cầu nhằm bảo vệ chống tấn công mạng (DDoS/bot) và duy trì hiệu năng tải trang.',
          'Bộ nhớ cục bộ trên trình duyệt (Local Storage / Session Storage): Một số tính năng tương tác trên trình duyệt (như lưu tùy chọn hiển thị, bộ lọc tạm thời hoặc ảnh bạn tự chọn khi dùng công cụ tạo thẻ cục bộ) chỉ được xử lý ngay trên thiết bị của bạn và không tự động tải lên máy chủ công khai.',
          'Dữ liệu chúng tôi KHÔNG thu thập từ khách xem thư viện: Hyu Premium không yêu cầu số điện thoại, địa chỉ nhà, thông tin thanh toán, tài khoản ngân hàng hay hồ sơ định danh cá nhân của người xem.'
        ]
      },
      {
        id: 'muc-dich-su-dung-du-lieu',
        heading: '3. Mục đích sử dụng dữ liệu kỹ thuật',
        paragraphs: [
          'Mọi dữ liệu kỹ thuật phát sinh ở tầng hạ tầng chỉ được sử dụng cho các mục đích hợp pháp và cần thiết sau:'
        ],
        bullets: [
          'Duy trì sự ổn định, tốc độ tải ảnh và khả năng hiển thị đúng trên máy tính cũng như điện thoại.',
          'Phát hiện, ngăn chặn lưu lượng truy cập bất thường, lạm dụng băng thông hoặc truy cập trái phép vào khu vực quản trị.',
          'Thống kê tổng quan ẩn danh (như lượt truy cập trang hoặc lỗi tải tài nguyên) để cải thiện trải nghiệm thư viện.'
        ]
      },
      {
        id: 'cookie-va-bo-nho-cuc-bo',
        heading: '4. Cookie và công nghệ lưu trữ cục bộ',
        paragraphs: [
          'Trang web không sử dụng cookie quảng cáo hoặc theo dõi hành vi chéo trang (cross-site tracking) để bán dữ liệu cho bên thứ ba.',
          'Trình duyệt của bạn có thể lưu bộ nhớ đệm (HTTP Cache) cho hình ảnh và tài nguyên tĩnh từ CDN nhằm giảm thời gian tải lại trang và tiết kiệm dung lượng mạng. Bạn có thể xóa bộ nhớ đệm hoặc vô hiệu hóa cookie bất kỳ lúc nào trong phần cài đặt trình duyệt.'
        ]
      },
      {
        id: 'chia-se-va-ben-thu-ba',
        heading: '5. Dịch vụ bên thứ ba và liên kết ngoài',
        paragraphs: [
          'Để vận hành thư viện miễn phí, nhanh và ổn định, Hyu Premium sử dụng các nhà cung cấp hạ tầng uy tín sau:'
        ],
        bullets: [
          'Vercel: Lưu trữ và phân phối giao diện web công khai.',
          'Cloudflare (R2 & Workers): Lưu trữ và tối ưu hóa phân phối hình ảnh hiển thị trên web.',
          'GitHub: Lưu trữ mã nguồn và danh mục dữ liệu công khai của thư viện.',
          'Nền tảng mạng xã hội (Pinterest, X, DeviantArt...): Khi quản trị viên xuất bản tác phẩm mới, hệ thống có thể tự động hoặc thủ công chia sẻ hình ảnh kèm tên tướng, tên tác phẩm, credit và liên kết về trang web lên tài khoản mạng xã hội chính thức của Hyu Premium. Quy trình này chỉ gửi thông tin tác phẩm công khai, không truyền dữ liệu cá nhân của người truy cập.'
        ]
      },
      {
        id: 'ban-quyen-va-credit',
        heading: '6. Bản quyền tác phẩm, ghi nguồn (Credit) và quy trình gỡ bỏ',
        paragraphs: [
          'Hyu Premium là dự án lưu trữ cộng đồng mang tính phi thương mại, tôn trọng quyền tác giả và nguồn sáng tạo của từng tác phẩm.',
          'Mỗi tác phẩm hiển thị trên thư viện đều cố gắng ghi nhận đầy đủ tên tướng, tên tác phẩm và tên tác giả/nguồn đóng góp (Credit). Hình ảnh chỉ phục vụ mục đích tham khảo, lưu trữ và thưởng thức nghệ thuật.'
        ],
        bullets: [
          'Nếu bạn là tác giả hoặc đại diện hợp pháp và nhận thấy tác phẩm bị ghi sai Credit, thiếu thông tin hoặc muốn yêu cầu ẩn/gỡ khỏi thư viện, vui lòng liên hệ trực tiếp với quản trị viên để được kiểm tra và xử lý kịp thời.',
          'Người dùng tải xuống hoặc chia sẻ lại hình ảnh từ thư viện cần giữ nguyên thông tin ghi nguồn (Credit) và không sử dụng vào mục đích thương mại trái phép hoặc mạo danh tác giả.'
        ]
      },
      {
        id: 'bao-mat-thong-tin',
        heading: '7. Bảo mật hệ thống và an toàn thông tin',
        paragraphs: [
          'Toàn bộ lưu lượng truy cập tới Hyu Premium đều được mã hóa qua giao thức HTTPS/TLS. Khu vực quản trị nội dung được tách biệt hoàn toàn khỏi giao diện công khai và yêu cầu xác thực riêng biệt.',
          'Dù chúng tôi áp dụng các biện pháp bảo vệ phù hợp với quy mô dự án, không có hệ thống truyền tải qua Internet nào đảm bảo an toàn tuyệt đối 100%. Khi gặp sự cố bảo mật, chúng tôi sẽ ưu tiên rà soát, thu hồi khóa truy cập liên quan và khắc phục trong thời gian sớm nhất.'
        ]
      },
      {
        id: 'quyen-rieng-tu-tre-em',
        heading: '8. Quyền riêng tư đối với trẻ em',
        paragraphs: [
          'Hyu Premium là thư viện hình ảnh nghệ thuật trò chơi và không hướng tới việc thu thập thông tin cá nhân của trẻ em dưới 13 tuổi (hoặc độ tuổi tương đương theo quy định pháp luật địa phương). Do trang web không yêu cầu đăng ký tài khoản đối với khách truy cập, chúng tôi không lưu giữ hồ sơ cá nhân của trẻ em.'
        ]
      },
      {
        id: 'quyen-cua-nguoi-dung-va-lien-he',
        heading: '9. Quyền của bạn và thông tin liên hệ',
        paragraphs: [
          'Bạn có quyền yêu cầu giải thích về cách trang web xử lý dữ liệu kỹ thuật, đề nghị chỉnh sửa thông tin Credit tác phẩm hoặc yêu cầu gỡ bỏ nội dung liên quan đến quyền sở hữu hợp pháp của bạn.',
          'Mọi yêu cầu liên quan đến chính sách bảo mật, quyền riêng tư hoặc bản quyền tác phẩm, vui lòng liên hệ qua trang Giới thiệu (/about) hoặc các kênh mạng xã hội chính thức của Hyu Premium.'
        ]
      },
      {
        id: 'cap-nhat-chinh-sach',
        heading: '10. Thay đổi và hiệu lực chính sách',
        paragraphs: [
          'Chính sách này có hiệu lực từ ngày 21/12/2026 và có thể được cập nhật định kỳ khi trang web bổ sung tính năng mới hoặc thay đổi hạ tầng kỹ thuật. Ngày cập nhật gần nhất luôn được hiển thị ở đầu bài viết để bạn dễ dàng theo dõi.'
        ]
      }
    ]
  }
];

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}
