# Tỷ Phú Ba Miền

Game cờ tỷ phú trên trình duyệt, bàn cờ 32 ô theo tỉnh thành Việt Nam. Hiện tại là bản chơi chuyền tay 2–4 người trên một máy.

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
| `HUONG-DAN-LAM-GAME.md` | Ghi chú thiết kế và lộ trình |

## Việc tiếp theo

- [ ] Bot để chơi một mình
- [ ] Mua đất được chọn luôn mức xây
- [ ] Báo cả bàn khi có người sắp thắng
- [ ] Thẻ "Ra sân bay", đồng hồ đếm ngược mỗi lượt
- [ ] Cho người chơi tự chọn ô để bán khi thiếu tiền
- [ ] Bản online (Node.js + Colyseus, server giữ `rules.js`)
