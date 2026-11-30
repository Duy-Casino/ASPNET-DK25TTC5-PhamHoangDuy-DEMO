namespace OnlineLearning.Domain.Enums;

// Tất cả enum được lưu dạng chuỗi (nvarchar) trong SQL Server — xem AppDbContext.ConfigureConventions.

public enum CourseLevel { Beginner, Intermediate, Advanced }

public enum CourseStatus { Draft, Pending, Published, Rejected }

public enum LessonType { Video, Article }

public enum EnrollmentStatus { Active, Completed, Revoked }

public enum OrderStatus { Pending, Paid, Cancelled, Expired, Refunded }

public enum PaymentProvider { VNPay, MoMo, Free, Test }

public enum PaymentStatus { Pending, Success, Failed }

public enum DiscountType { Percentage, FixedAmount }

public enum QuestionType { SingleChoice, MultipleChoice, TrueFalse }

public enum NotificationType { System, Order, Course, Certificate, Review, Message, Points }

/// <summary>Loại giao dịch điểm.</summary>
/// <summary>Restore: hoàn lại điểm đã dùng khi thanh toán (đơn bị hủy, hết hạn hoặc hoàn tiền).</summary>
public enum PointTransactionType { Earn, Spend, Revoke, Adjust, Restore }

public enum ShareChannel { Facebook, Zalo, CopyLink, Other }

/// <summary>Loại mục trong hồ sơ giảng viên.</summary>
public enum ExperienceType { Work, Education, Certification }

/// <summary>Dòng sổ thu nhập giảng viên: bán khóa học (+) hoặc hoàn tiền (−).</summary>
public enum EarningType { Sale, Refund }

/// <summary>Trạng thái yêu cầu rút tiền của giảng viên.</summary>
public enum PayoutStatus { Requested, Paid, Rejected, Cancelled }

/// <summary>Trạng thái yêu cầu hoàn tiền của học viên.</summary>
public enum RefundRequestStatus { Pending, Approved, Rejected }

/// <summary>Trạng thái quà tặng: chờ thanh toán → đã gửi → đã nhận; hủy khi đơn bị hủy/hoàn tiền trước khi nhận.</summary>
public enum GiftStatus { Pending, Sent, Redeemed, Cancelled }

/// <summary>Loại yêu cầu hỗ trợ học tập.</summary>
public enum SupportRequestType { QuizRetake, VideoIssue, ProgressIssue, CertificateIssue, Other }

public enum SupportRequestStatus { Open, Resolved, Rejected }

public enum InstructorApplicationStatus { Pending, Approved, Rejected }

/// <summary>Nhóm nhận thông báo hàng loạt.</summary>
public enum AnnouncementAudience { Everyone, Students, Instructors, CourseStudents }

/// <summary>Loại đơn vị liên kết bán khóa học.</summary>
public enum OrganizationType { TrainingCenter, School, University, Enterprise, Other }

/// <summary>Pending: chờ Admin duyệt; Active: đang hoạt động; Rejected: bị từ chối; Suspended: tạm ngừng.</summary>
public enum OrganizationStatus { Pending, Active, Rejected, Suspended }

/// <summary>Owner: chủ đơn vị; Manager: quản lý (thành viên, khóa học, doanh thu); Instructor: giảng viên của đơn vị.</summary>
public enum OrganizationRole { Owner, Manager, Instructor }

/// <summary>
/// Hình thức khóa học. SelfPaced: tự học video (E-learning). LiveOnline: lớp học trực tuyến theo lịch.
/// Blended: kết hợp video tự học và buổi học trực tuyến. InPerson: lớp học trực tiếp tại địa điểm của đơn vị.
/// </summary>
public enum CourseDeliveryMode { SelfPaced, LiveOnline, Blended, InPerson }

/// <summary>Nền tảng tổ chức buổi học.</summary>
public enum MeetingPlatform { Zoom, GoogleMeet, MicrosoftTeams, Other, InPerson }

/// <summary>
/// Vị trí banner quảng cáo. HomeHero: dải lớn sau "Khóa học nổi bật" (tối đa 3, xoay vòng). HomeMiddle: giữa trang chủ.
/// CatalogInline: một dải trong danh sách khóa học (trang 1). SideRail: hai cột hai bên trang chủ, chỉ màn hình rất rộng.
/// </summary>
public enum AdPlacement { HomeHero, HomeMiddle, CatalogInline, SideRail }

/// <summary>Phiên chat tư vấn: Open đang mở, Closed đã kết thúc.</summary>
public enum SupportChatStatus { Open, Closed }

/// <summary>Người gửi tin trong chat tư vấn.</summary>
public enum SupportSender { Visitor, Agent, System }

/// <summary>Nội dung bị báo cáo vi phạm.</summary>
public enum ReportTarget { LessonQuestion, LessonAnswer, Message, Profile }

/// <summary>Open: chờ xử lý. Resolved: đã gỡ nội dung. Dismissed: không vi phạm.</summary>
public enum ReportStatus { Open, Resolved, Dismissed }

/// <summary>
/// Open: đang tuyển sinh. Confirmed: đã đủ điều kiện mở lớp. Ongoing: đang học. Completed: đã kết thúc. Cancelled: đã hủy.
/// </summary>
public enum ClassStatus { Open, Confirmed, Ongoing, Completed, Cancelled }
