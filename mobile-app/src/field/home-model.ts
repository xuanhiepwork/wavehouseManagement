import type { MobileUser } from '../auth/session.ts';
import { roleLabel, suggestedItems, workItemsFor, type WorkItem } from '../navigation/work-items.ts';
import { positionOf, scopeLabel } from '../navigation/role-policy.ts';
const presentation = {
  COUNTER_STAFF: ['Ca làm tại quầy','Ca được công bố hôm nay','Công việc tại quầy','Kiểm tra điểm bán được phân công, doanh thu và hàng hóa theo ca.'],
  STORE_STAFF: ['Cửa hàng của bạn','Lịch tại cửa hàng','Vận hành cửa hàng','Theo dõi hàng hóa tại cửa hàng trực thuộc, nhận hàng, kiểm kê và doanh thu.'],
  OPERATIONS_STAFF: ['Nhiệm vụ vận hành','Lịch Bếp · Kho · Giao hàng','Công việc kho và giao hàng','Kiểm tra kho bếp và chuyến được giao; chỉ thao tác khi đã dừng xe an toàn.'],
  AREA_MANAGER: ['Điều hành khu vực','Tình hình khu vực hôm nay','Cần xử lý trong khu vực','Theo dõi điểm bán, hồ sơ cần duyệt và phân ca trong khu vực.'],
  GENERAL_MANAGER: ['Điều hành toàn chuỗi','Tình hình toàn chuỗi','Điều hành và phê duyệt','Điều phối kho, phân phối, lịch nhân sự và quyết định nghiệp vụ toàn chuỗi.'],
  ADMIN: ['Quản trị hệ thống','Tổng quan nghiệp vụ','Giám sát và quản trị','Giám sát nghiệp vụ toàn hệ thống. Quản lý tài khoản và cấu hình chuyên sâu trên Web.'],
} as const;
export interface LiveHomeModel { readonly roleLabel:string; readonly heroTitle:string; readonly todayTitle:string; readonly workTitle:string; readonly heroDescription:string; readonly scopeLabel:string; readonly work:readonly WorkItem[]; readonly recommendations:readonly WorkItem[]; }
export function liveHomeFor(user:MobileUser):LiveHomeModel {
  const p=positionOf(user); const [heroTitle,todayTitle,workTitle,heroDescription]=p?presentation[p]:['Tài khoản của bạn','Thông tin phân công','Công việc','Chưa có hồ sơ V2 hợp lệ. Liên hệ quản lý để được cấp quyền.'];
  return {roleLabel:roleLabel(user),heroTitle,todayTitle,workTitle,heroDescription,scopeLabel:scopeLabel(user),work:workItemsFor(user),recommendations:suggestedItems()};
}
export function displayBusinessDay(isoDay:string):string {const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDay);return match?`${match[3]}/${match[2]}/${match[1]}`:isoDay;}
