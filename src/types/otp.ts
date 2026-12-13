export type MainTab = "adobe" | "netflix" | "gpt" | "two_factor";
export type AdobeSubForm = 0 | 1 | 2; // 0: Lấy tài khoản, 1: Kiểm tra tài khoản, 2: Nhận OTP
export type NetflixSubForm = 0 | 1 | 2 | 3; // 0: Hộ gia đình, 1: Mã 6 số, 2: OTP Đăng Nhập, 3: Lấy Mật Khẩu

export type AccountStatusType = "active" | "inactive" | "not_found" | "unchecked" | "unknown";

export interface AccountResult {
  account: string;
  password?: string;
  plan?: string;
  expired_at?: string;
  note?: string;
  status?: string;
  status_type?: AccountStatusType;
  organization?: string | null;
  profile_name?: string | null;
  status_check_enabled?: boolean | null;
  organization_id?: string | number | null;
  team_change?: {
    previousName?: string | null;
    currentName?: string | null;
    changedAt?: string | null;
  } | null;
}

export interface OrgSwitchResponse {
  success?: boolean;
  status?: "waiting" | "sending" | "success" | "completed" | "failed" | string;
  position?: number;
  etaSeconds?: number;
  newOrgName?: string;
  accountResult?: AccountResult;
  error?: string;
  message?: string;
}

export interface OtpResult {
  code: string;
  subject?: string;
  from?: string;
  date?: string;
  message?: string;
  duration_ms?: number;
}

export interface GptOtpResult {
  code: string;
  email?: string;
  message?: string;
  duration_ms?: number;
}

export interface HouseholdResult {
  link: string;
  sent_time?: string;
  message?: string;
  cooldown?: number;
}

export interface ToastMessage {
  type: "success" | "error" | "info";
  text: string;
}
