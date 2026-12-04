#!/bin/sh
# 방 소품을 모두 다시 그립니다. 사용: PY=파이썬 OUT=출력폴더 sh render_room.sh
cd "$(dirname "$0")"; R="$PY render.py"
VIEW=-2.1,-1,.005,-2.32 $R fireplace.glsl "$OUT/fire_" 840 1290 1 160
VIEW=-2.1,-1,.005,-2.85 $R fireplace_tall.glsl "$OUT/firetall_" 840 1000 1 160
VIEW=-2.5,-.9,.005,3.78 $R bookcase.glsl "$OUT/book_" 1000 760 1 160
VIEW=-2,4.3,.005,-2.85 $R wallshelf.glsl "$OUT/wall_" 800 620 1 160
VIEW=-2.1,-1.1,.005,-5.59 $R gifts.glsl "$OUT/gift_" 840 520 1 160
VIEW=-2.1,-1.1,.005,3.4 $R gifts.glsl "$OUT/gifttall_" 840 520 1 160
$R outside.glsl "$OUT/out_" 1290 990 1 128
mkdir -p "$OUT/lie" "$OUT/santa"
$R lie_body.glsl "$OUT/lie/" 1108 1162 8 96
$R lie_front.glsl "$OUT/lief" 1108 1162 1 128
$R santa.glsl "$OUT/santa/" 1104 672 24 64
