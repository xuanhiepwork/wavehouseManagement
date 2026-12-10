import type { MobileUser } from '../auth/session.ts';
import type { BrandIconName } from '../design/BrandIcon.tsx';
import { positionOf, scopeLabel, type Position } from './role-policy.ts';
export { scopeLabel };
export interface WorkItem { readonly href: string; readonly title: string; readonly subtitle: string; readonly icon: BrandIconName; }
export interface WorkGroup { readonly title: string; readonly items: readonly WorkItem[]; }
const item = (href:string,title:string,subtitle:string,icon:BrandIconName):WorkItem => ({href,title,subtitle,icon});
const sales = item('/field/sales','Bán hàng','Báo cáo doanh thu ca','sales');
const receive = item('/field/receiving','Nhận hàng','Kiểm đếm và đối chiếu','receiving');
const stock = item('/field/inventory','Tồn tại quầy','Tồn kho và kiểm kê theo ca','inventory');
const schedule = item('/field/schedule','Lịch cá nhân','Ca chính thức và đăng ký lịch rảnh','schedule');
const kitchen = item('/field/kitchen','Kho bếp trung tâm','Nhập nguyên liệu, mẻ pha chế và tồn kho','inventory');
const delivery = item('/field/deliveries','Chuyến giao được giao','Điểm giao và xuất chuyến','delivery');
const operationsSchedule = item('/field/schedule','Lịch vận hành','Nhiệm vụ Bếp · Kho · Giao hàng','schedule');
const roster = item('/field/roster','Phân ca bán hàng','Lập lịch và điều chỉnh phân công','roster');
const chainRoster = {...roster,title:'Phân ca toàn chuỗi',subtitle:'Lịch bán hàng và vận hành'};
const approvals = item('/field/sales','Duyệt báo cáo','Doanh thu cần rà soát','sales');
const inventory = {...stock,title:'Tồn kho điểm bán',subtitle:'Xem tồn kho trong phạm vi được cấp'};
const recon = item('/field/reconciliation','Đối soát G6/G7','Kết luận sai lệch, theo dõi thu hồi','receiving');
const writeoffs = item('/field/writeoffs','Hủy hàng G8','Rà soát và phê duyệt chứng từ','inventory');
const distribution = {...delivery,title:'Phân phối hàng',subtitle:'Theo dõi và xuất chuyến được duyệt'};
const managerSchedule = {...schedule,title:'Tra cứu lịch',subtitle:'Lịch được công bố theo phạm vi'};
const group=(title:string,...items:WorkItem[]):WorkGroup=>({title,items});
const groups:Record<Position,readonly WorkGroup[]> = {
  COUNTER_STAFF: [group('Ca bán tại quầy',sales,receive,stock),group('Ca làm của tôi',schedule)],
  STORE_STAFF: [group('Vận hành cửa hàng',{...stock,title:'Tồn cửa hàng',subtitle:'Kiểm kê tại cửa hàng trực thuộc'},{...receive,title:'Nhận hàng cửa hàng'}, {...sales,title:'Doanh thu cửa hàng'}),group('Lịch tại cửa hàng',schedule)],
  OPERATIONS_STAFF: [group('Bếp và kho',kitchen,{...writeoffs,title:'Hồ sơ hao hụt (xem)',subtitle:'Chỉ tra cứu chứng từ được cấp quyền'}),group('Giao hàng và nhiệm vụ',delivery,operationsSchedule)],
  AREA_MANAGER: [group('Điều hành khu vực',item('/field/manager','Quản lý khu vực','Tổng quan điểm bán, phiếu chờ duyệt','manager'),approvals,inventory),group('Giao nhận và đối soát',{...receive,title:'Giao nhận khu vực'},recon,{...writeoffs,title:'Hủy hàng (xem)',subtitle:'Theo dõi chứng từ trong khu vực'}),group('Nhân sự khu vực',roster,managerSchedule)],
  GENERAL_MANAGER: [group('Điều hành toàn chuỗi',item('/field/manager','Tổng quan toàn chuỗi','Kế hoạch và hồ sơ cần duyệt','manager'),approvals,inventory),group('Chuỗi cung ứng',kitchen,distribution,{...recon,subtitle:'Kết luận G6 và duyệt thu hồi G7'},writeoffs),group('Nhân sự toàn chuỗi',chainRoster,managerSchedule)],
  ADMIN: [group('Quản trị và giám sát',item('/field/manager','Tổng quan hệ thống','Giám sát nghiệp vụ; cấu hình trên Web','manager'),approvals,inventory),group('Kho và phân phối',kitchen,distribution,{...receive,title:'Giao nhận điểm bán'}, {...recon,subtitle:'Kết luận G6 và duyệt thu hồi G7'},writeoffs),group('Nhân sự hệ thống',chainRoster,managerSchedule)],
};
const labels:Record<Position,string>={COUNTER_STAFF:'Nhân viên quầy',STORE_STAFF:'Nhân viên cửa hàng',OPERATIONS_STAFF:'Nhân viên vận hành',AREA_MANAGER:'Quản lý khu vực',GENERAL_MANAGER:'Quản lý tổng',ADMIN:'Quản trị viên'};
export function roleLabel(user:MobileUser):string {const p=positionOf(user);return p?labels[p]:user.role==='STAFF'&&user.workKind==='SALES'?'Nhân viên bán hàng (tài khoản cũ)':'Tài khoản chưa đủ phân quyền';}
export function workGroupsFor(user:MobileUser):readonly WorkGroup[]{const p=positionOf(user);return p?groups[p]:[];}
export function workItemsFor(user:MobileUser):readonly WorkItem[]{return workGroupsFor(user).flatMap(g=>g.items);}
export function suggestedItems():readonly WorkItem[]{return [item('/ingredients','Nguyên liệu','Tra cứu đơn vị và tồn tối thiểu','ingredients'),item('/products','Sản phẩm','Giá bán theo kích cỡ','products'),item('/recipes','Công thức','Định lượng và phiên bản','recipes')];}
export function historyItemsFor(user:MobileUser):readonly WorkItem[]{return workItemsFor(user).filter(x=>x.href!=='/field/roster'&&x.href!=='/field/schedule'&&x.href!=='/field/manager').map(x=>({...x,subtitle:'Tra cứu hồ sơ và trạng thái theo quyền'}));}
