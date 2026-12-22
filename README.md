# Hành Trình Việt Nam

Game cờ tỷ phú trên trình duyệt, giao diện và bàn cờ 32 ô lấy thẳng từ ảnh mẫu `assets/scene.webp` (phong cảnh, khung thẻ người chơi, thanh đáy, bàn cờ địa danh Việt Nam). Hiện tại là bản chơi chuyền tay 2–4 người trên một máy.

## Luật chính

- Đi qua hoặc dừng ở **Bắt đầu**: +300 xu.
- **Đảo hoang** (góc Đảo Phú Quốc, nhà giam): tới lượt mình, chọn 1 trong 3 cách: đổ ra đôi (ra tù và đi luôn số vừa đổ), dùng thẻ ra tù, hoặc nộp 200 xu. Dùng thẻ hay nộp tiền thì được đổ xúc xắc đi như thường. Ở tối đa 3 lượt.
- **Sân bay**: lượt sau được trả 25 xu để bay tới một đất trống bất kỳ (không bay vào đất đã có chủ), hoặc đổ xúc xắc như thường. Bay qua Bắt đầu vẫn được +300.
- **Đấu trường** (Festival Việt Nam, lễ hội): trả 50 xu mở lễ hội trên một đất (hoặc bãi biển) của mình. Tiền thuê ở đó ×1.8; mỗi lần chọn lại đúng đất đang có lễ hội thì cộng thêm 0.2 (×2.0, ×2.2, …). Chọn đất khác thì quay về ×1.8. Có thể bỏ qua.
- **Xây nhà**: dừng ở đất trống thì chọn luôn mức muốn mua: chỉ đất, Nhà nhỏ, Nhà lầu hoặc Biệt thự. Dừng lại ở đất của mình thì xây lên thẳng mức cao hơn. Khách sạn chỉ xây được khi đang có Biệt thự và đã qua Bắt đầu ít nhất 1 lần; khách sạn không bị mua lại. Mỗi bậc giá 60% tiền đất.
- **Mua lại** đất người khác với giá gấp đôi, xong được xây tiếp luôn.
- Thắng khi: trọn 3 nhóm màu, đủ 4 bãi biển, hoặc là người cuối cùng chưa phá sản.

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
- [ ] Thẻ "Ra sân bay", đồng hồ đếm ngược mỗi lượt
- [ ] Cho người chơi tự chọn ô để bán khi thiếu tiền
- [ ] Bản online (Node.js + Colyseus, server giữ `rules.js`)
