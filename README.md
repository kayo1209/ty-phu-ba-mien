# Hành Trình Việt Nam

Game cờ tỷ phú trên trình duyệt, bàn cờ minh họa 32 ô theo địa danh Việt Nam, vẽ sẵn góc nhìn chéo (`assets/board.webp`). Hiện tại là bản chơi chuyền tay 2–4 người trên một máy.

## Luật chính

- Đi qua hoặc dừng ở **Xuất phát**: +300 xu.
- **Côn Đảo** (nhà giam): tới lượt mình, chọn 1 trong 3 cách: đổ ra đôi (ra tù và đi luôn số vừa đổ), dùng thẻ ra tù, hoặc nộp 200 xu. Dùng thẻ hay nộp tiền thì được đổ xúc xắc đi như thường. Ở tối đa 3 lượt.
- **Sân bay**: lượt sau được trả 25 xu để bay tới một đất trống bất kỳ (không bay vào đất đã có chủ), hoặc đổ xúc xắc như thường. Bay qua Xuất phát vẫn được +300.
- **Lễ hội**: trả 50 xu mở lễ hội trên một đất (hoặc bãi biển) của mình. Tiền thuê ở đó ×1.8; mỗi lần chọn lại đúng đất đang có lễ hội thì cộng thêm 0.2 (×2.0, ×2.2, …). Chọn đất khác thì quay về ×1.8. Có thể bỏ qua.
- Thắng khi: trọn 3 nhóm màu, đủ 4 bãi biển, hoặc là người cuối cùng chưa phá sản.

Hình không có dải màu nhóm, nên 8 nhóm đất (2–3 ô liền nhau) do game tự chia, xem `BOARD` trong `rules.js`.

Bàn cờ là lưới 9×9: 32 ô viền vuông bằng nhau, nghiêng 3D bằng CSS. Khi mở game, `index.html` nắn hình gốc (vẽ phối cảnh, ô góc to hơn) cho khớp lưới bằng phép chiếu từ 4 đỉnh sân cỏ đo trên hình (`FIELD`) và độ dày vòng ô (`E`). Đổi hình bàn cờ thì sửa `BOARD` trong `rules.js` và đo lại 2 giá trị đó.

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
| `assets/board.webp` | Hình bàn cờ; giao diện chỉ vẽ thêm giá, nhà, chủ đất, quân cờ lên trên |
| `HUONG-DAN-LAM-GAME.md` | Ghi chú thiết kế và lộ trình |

## Việc tiếp theo

- [ ] Bot để chơi một mình
- [ ] Mua đất được chọn luôn mức xây
- [ ] Báo cả bàn khi có người sắp thắng
- [ ] Thẻ "Ra sân bay", đồng hồ đếm ngược mỗi lượt
- [ ] Cho người chơi tự chọn ô để bán khi thiếu tiền
- [ ] Bản online (Node.js + Colyseus, server giữ `rules.js`)
