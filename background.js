chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "qr-decode",
    title: "识别二维码",
    contexts: ["image"]
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "qr-decode") {
    try {
      // 在后台 fetch 图片，不受页面 CORS 限制
      const res = await fetch(info.srcUrl, { mode: "no-cors" });
      const blob = await res.blob();
      const reader = new FileReader();
      reader.onload = () => {
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["jsQR.js"]
        }, () => {
          chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: decodeQRCode,
            args: [reader.result] // base64 data URL
          });
        });
      };
      reader.readAsDataURL(blob);
    } catch (e) {
      console.error("下载图片失败:", e);
    }
  }
});

async function decodeQRCode(dataUrl) {
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();

    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, canvas.width, canvas.height);

    if (code) {
      if (code.data.startsWith("http")) {
        const open = confirm("二维码内容：\n" + code.data + "\n\n【确定】打开链接\n【取消】复制到剪贴板");
        if (open) {
          window.open(code.data, "_blank");
        } else {
          await navigator.clipboard.writeText(code.data);
          alert("已复制到剪贴板！");
        }
      } else {
        const copy = confirm("二维码内容：\n" + code.data + "\n\n【确定】复制到剪贴板\n【取消】不执行任何操作");
        if (copy) {
          await navigator.clipboard.writeText(code.data);
          alert("已复制到剪贴板！");
        }
      }
    } else {
      alert("未能识别二维码。");
    }
  } catch (e) {
    alert("识别出错：" + e);
  }
}