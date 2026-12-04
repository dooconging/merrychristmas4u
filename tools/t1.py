import cv2,numpy as np
A='~/Documents/Codex/2026-12-03/referenced-chatgpt-conversation-this-is-an/outputs/christmas-invitation/public/assets/'
c=cv2.imread(A+'card-cover.png',-1);i=cv2.imread(A+'card-inside.png',-1)
print('alpha',c[...,3].min(),i[...,3].min())
def warp(im,q,w,h):
    M=cv2.getPerspectiveTransform(np.float32(q),np.float32([[0,0],[w,0],[w,h],[0,h]]));return cv2.warpPerspective(im,M,(w,h),flags=cv2.INTER_CUBIC)
cv2.imwrite('tex/cover_rect.png',warp(c,[(250,181),(1328,140),(1274,887),(146,853)],1410,940)[...,:3])
cv2.imwrite('tex/l.png',warp(i,[(28,40),(768,64),(768,954),(28,982)],740,940))
cv2.imwrite('tex/r.png',warp(i,[(768,64),(1507,40),(1507,982),(768,954)],740,940))
