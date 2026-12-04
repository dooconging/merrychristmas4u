#!/bin/sh
# 첨부 음원을 초대장용으로 다듬습니다. 사용: FF=ffmpeg경로 SRC=원본폴더 sh tools/make_sounds.sh
set -e
cd "$(dirname "$0")/.."; O=public/assets/sound; FF=${FF:-ffmpeg}; SRC=${SRC:-$HOME/Desktop}
run(){ "$FF" -nostdin -v error -y "$@"; }
# 배경음: 끝의 빈 소리를 줄이고 부드럽게 끝냄
run -i "$SRC"/ES_Rock-A-Bye*.mp3 -t 88 -af "loudnorm=I=-20:TP=-3,afade=t=out:st=86:d=2" -ar 44100 -c:a libmp3lame -b:a 96k $O/bgm.mp3
# 울음: 조용한 앞부분을 빼고 사이의 빈 시간을 줄임
run -i "$SRC"/ES_Voices*.wav -filter_complex "[0:a]aformat=channel_layouts=mono,asplit=3[a][b][c];[a]atrim=0.88:2.05,asetpts=N/SR/TB,afade=t=in:d=0.02,afade=t=out:st=1.09:d=0.08[x];[b]atrim=2.2:3.05,asetpts=N/SR/TB,afade=t=in:d=0.02,afade=t=out:st=0.77:d=0.08[y];[c]atrim=3.15:4.41,asetpts=N/SR/TB,afade=t=in:d=0.02,afade=t=out:st=1.06:d=0.2[z];[x][y][z]concat=n=3:v=0:a=1,acompressor=threshold=-22dB:ratio=3:attack=5:release=120,volume=6dB,alimiter=limit=0.6:level=0" -ar 44100 -c:a libmp3lame -b:a 96k $O/sad.mp3
# 수락: 들리지 않는 긴 꼬리를 줄임
run -i "$SRC"/ES_Musical*.mp3 -t 2.2 -af "volume=6dB,alimiter=limit=0.7:level=0,afade=t=out:st=1.5:d=0.7" -ar 44100 -c:a libmp3lame -b:a 112k $O/win.mp3
# 버튼: 뒤의 빈 소리를 자름. 누르자마자 나도록 압축하지 않은 파일로 저장
run -i "$SRC"/ES_User*.mp3 -af "aformat=channel_layouts=mono,silenceremove=start_periods=1:start_threshold=-50dB,atrim=0:0.2,volume=5dB,alimiter=limit=0.6:level=0,afade=t=out:st=0.14:d=0.06" -ar 44100 -c:a pcm_s16le $O/click.wav
# 카드 펼치기: 겉장이 들리는 소리 + 종이가 넘어가는 소리 (Kenney, CC0)
run -i source-assets/bookOpen.ogg -i source-assets/bookFlip1.ogg -filter_complex "[0:a]aformat=sample_rates=44100:channel_layouts=mono,volume=4dB,adelay=20[a];[1:a]aformat=sample_rates=44100:channel_layouts=mono,acompressor=threshold=-40dB:ratio=3:attack=3:release=80,volume=14dB,adelay=130[b];[a][b]amix=inputs=2:duration=longest:normalize=0,lowpass=f=9000,alimiter=limit=0.55:level=0,apad=pad_dur=0.05" -ar 44100 -c:a libmp3lame -b:a 96k $O/open.mp3
