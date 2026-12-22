# Hành Trình Việt Nam

Game cờ tỷ phú trên trình duyệt, giao diện và bàn cờ 32 ô lấy thẳng từ ảnh mẫu `assets/scene.webp` (phong cảnh, khung thẻ người chơi, thanh đáy, bàn cờ địa danh Việt Nam). Hiện tại là bản chơi chuyền tay 2–4 người trên một máy.

## Luật chính

Theo tài liệu "Bộ luật chi tiết của Business Tour"; 1 xu = 1.000 trong tài liệu.

- **Vào trận**: vốn 2.000 xu (hoặc vốn giải đấu 2.000/2.100/2.200/2.300 theo thứ tự lượt), 20 phút, 60 phút hoặc không giới hạn; người đi đầu ngẫu nhiên; 3 thành phố ngẫu nhiên là **lễ hội**, thuê ×2 cả ván.
- **Xúc xắc**: đổ đôi được đổ thêm; đôi 3 lần liền thì ra Đảo hoang.
- **Xây**: vòng đầu tối đa 2 nhà một ô; đã qua Bắt đầu thì tối đa 3 nhà; khách sạn khi quay lại ô đã có 3 nhà. Mỗi cấp giá 60% tiền đất.
- **Tiền thuê** theo cấp: 15%, 30%, 60%, 125%, 200% giá đất (tỉ lệ trong bảng minh hoạ của tài liệu); độc quyền nhóm màu ×2.
- **Mua lại**: trả thuê xong được mua lại với giá gấp đôi số tiền đã bỏ vào ô, rồi xây tiếp luôn. Không mua lại được khách sạn và bãi biển.
- **Bãi biển**: thuê 25/50/100 theo số bãi đang có.
- **Bắt đầu** +300. **Đảo hoang** giữ tối đa 3 lượt: nộp 200, đổ đôi, dùng thẻ hoặc chờ hết hạn. **Thuế** 10% giá trị tài sản (đất + nhà).
- **Sân bay** (du lịch): lượt sau trả 50 xu tới đất chưa có chủ hoặc của mình.
- **Đấu trường** (giải đấu): trả 50 xu đăng cai ở một thành phố của mình; hệ số chung cả bàn tăng dần ×2, ×3, ×4…; đi theo ô khi đổi chủ; nhân chung với lễ hội.
- **Cơ hội**: 13 thẻ (`CARDS`). Thẻ giảm/tăng tiền thuê giữ lại và tự dùng; thẻ thoát đảo giữ lại để tự chọn lúc dùng.
- **Thiếu tiền**: bán tài sản cho ngân hàng 75%, vẫn thiếu thì phá sản.
- **Thắng**: độc quyền 3 nhóm màu; trọn một cạnh bàn (kể cả bãi biển); đủ 4 bãi biển; người cuối cùng còn trong trận; nhiều vốn nhất khi hết giờ.

Khác tài liệu vì bàn cờ vẽ theo ảnh mẫu: 17 thành phố (tài liệu 20), 5 ô rút thẻ (3), 2 ô thuế (1). Chưa có: 2 đấu 2, bot, online, đạo cụ, đấu giá.

Tên ô, thứ tự và giá lấy đúng như in trên ảnh (8K = 8 xu); 7 nhóm màu theo dải màu in trên ô; 4 bãi biển là Phú Quốc, Nha Trang, Mũi Né, Sầm Sơn. Khu nghỉ dưỡng không in giá nên game đặt 400. Xem `BOARD` trong `rules.js`.

Màn ngang đủ cao: cả màn chơi là ảnh mẫu 1344×756, co giãn theo cửa sổ. Bàn cờ hiện ra chính là bàn vẽ trong ảnh; mỗi ô trong suốt được bẻ theo đúng 4 góc của ô in (`QUAD`) để vẽ khung màu chủ đất, nhà, giá thuê, quân cờ, và đặt thẻ người chơi, thanh đáy, bảng điều khiển che đúng chỗ thẻ, thanh, xúc xắc in sẵn. Ghế không có người thì hiện thẻ "Ghế trống".

Màn dọc và màn ngang thấp: nền là ảnh mẫu làm mờ; bàn cờ được nắn từ ảnh thành lưới 9×9 ô vuông theo cùng các góc ô đó. Trong ô, `spot(i, f, d)` cho vị trí nhà, cờ, giá, quân: `f` theo chiều đi, `d` từ sân cỏ ra mép ngoài. Đổi ảnh thì sửa `BOARD` trong `rules.js` và đo lại `IN`, `OUT`, `TIP`, `NOART`, `.gate` trong `index.html`.

## Chạy thử

Trình duyệt chặn `rules.js` khi mở `index.html` trực tiếp bằng `file://`, nên cần một server tĩnh:

```powershell
npx serve .
```

rồi mở địa chỉ nó in ra.

## Test luật

```powershell
node test.js
```

## Cấu trúc

| File | Vai trò |
|---|---|
| `rules.js` | Toàn bộ luật, hàm thuần `apply(state, action)`; dùng lại được trên server |
| `test.js` | Test cho từng luật + 300 ván chơi ngẫu nhiên |
| `index.html` | Vẽ bàn cờ và gửi action khi bấm |
| `assets/scene.webp` | Ảnh mẫu: nền, bàn cờ, khung thẻ; giao diện chỉ vẽ thêm giá, nhà, chủ đất, quân cờ lên trên |
| `assets/house/<màu><bậc>.webp` | 16 công trình: 4 màu (đỏ, xanh lá, vàng, xanh dương theo thứ tự người chơi) × 4 bậc |
| `HUONG-DAN-LAM-GAME.md` | Ghi chú thiết kế và lộ trình |

## Việc tiếp theo

- [ ] Bot để chơi một mình
- [ ] Báo cả bàn khi có người sắp thắng
- [ ] Chế độ 2 đấu 2
- [ ] Cho người chơi tự chọn ô để bán khi thiếu tiền
- [ ] Bản online (Node.js + Colyseus, server giữ `rules.js`)
