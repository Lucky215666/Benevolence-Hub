import {
  downloadMedia,
  fetchDonorData,
  findActivityById,
  findActivityQr,
} from "../../lib/data-store";
import { getDonorId } from "../../lib/session";

// 校验文件归属后返回演示附件，浏览器无法获取他人名下的文件。
export const dynamic = "force-dynamic";

// 出错时返回与站点风格一致的提示页，保留重试、返回与联系入口（F05）。
function errorPage(options: {
  status: number;
  title: string;
  message: string;
  actions: { label: string; href?: string; reload?: boolean; back?: boolean }[];
}) {
  const buttons = options.actions
    .map((action) => {
      if (action.href) {
        return `<a class="btn" href="${action.href}">${action.label}</a>`;
      }
      if (action.reload) {
        return `<a class="btn" href="javascript:location.reload()">${action.label}</a>`;
      }
      return `<a class="btn" href="javascript:history.back()">${action.label}</a>`;
    })
    .join("");
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${options.title}</title>
<style>
  :root { --ink:#16325c; --muted:#5b7396; --line:#e3ebf6; --grad:linear-gradient(135deg,#3b82f6,#6366f1); }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { min-height:100vh; display:flex; align-items:center; justify-content:center; background:#f3f7fd; color:var(--ink);
         font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Helvetica Neue",sans-serif; padding:24px; }
  .card { width:100%; max-width:420px; background:#fff; border-radius:24px; padding:32px 26px;
          box-shadow:0 12px 32px rgba(22,50,92,.08); text-align:center; }
  .icon { width:56px; height:56px; margin:0 auto 16px; border-radius:50%; background:var(--grad);
          display:flex; align-items:center; justify-content:center; color:#fff; font-size:26px; }
  h1 { font-size:19px; margin-bottom:10px; }
  p { font-size:14px; color:var(--muted); line-height:1.7; margin-bottom:22px; }
  .btn { display:block; text-decoration:none; color:#fff; background:var(--grad); border-radius:999px;
         padding:12px 18px; font-size:15px; margin-bottom:10px; }
  .btn.ghost { background:#fff; color:#2f6bd8; border:1px solid var(--line); }
  details { margin-top:14px; text-align:left; }
  summary { font-size:13px; color:var(--muted); cursor:pointer; }
  details p { margin-top:8px; font-size:13px; }
</style>
</head>
<body>
  <div class="card">
    <div class="icon">!</div>
    <h1>${options.title}</h1>
    <p>${options.message}</p>
    ${buttons}
    <details><summary>需要帮助？</summary><p>若多次尝试仍无法打开，请联系项目运营协助获取。正式联系渠道待机构确认。</p></details>
  </div>
</body>
</html>`;
  return new Response(html, {
    status: options.status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}

// 活动社群二维码：登录 + 已报名（且已改初始密码）的成员才能获取。
// 二维码属于活动而非个人，归属校验是「是否为该活动报名成员」。
async function serveActivityQr(activityId: string) {
  const sessionDonor = await getDonorId();
  if (!sessionDonor) {
    return errorPage({
      status: 401,
      title: "登录状态已失效",
      message: "为了保护社群安全，请先登录后再扫码。",
      actions: [{ label: "去登录", href: "/login?error=expired" }],
    });
  }
  try {
    const data = await fetchDonorData(sessionDonor);
    // 仍在使用初始密码时同样禁止获取，保证强制改密在服务端生效。
    if (data.needPasswordChange) {
      return errorPage({
        status: 403,
        title: "请先修改密码",
        message: "你正在使用初始密码，请先设置新密码后再加入活动社群。",
        actions: [{ label: "去修改密码", href: "/change-password" }],
      });
    }
    const [activity, qr] = await Promise.all([findActivityById(activityId), findActivityQr(activityId)]);
    if (!activity) {
      return errorPage({
        status: 404,
        title: "活动不存在",
        message: "没有找到对应的活动，可能已下线。",
        actions: [{ label: "返回上一页", back: true }],
      });
    }
    // 先做成员校验，再谈二维码是否存在，避免向非成员暴露二维码的上传状态。
    const registered = data.registrations.some(
      (item) => item.activityId === activityId && item.status !== "已取消",
    );
    if (!registered) {
      return errorPage({
        status: 403,
        title: "仅限已报名的伙伴",
        message: `社群二维码只对已报名「${activity.name}」的成员开放。`,
        actions: [{ label: "返回上一页", back: true }],
      });
    }
    if (!activity.communityQr || !qr) {
      return errorPage({
        status: 404,
        title: "二维码暂未提供",
        message: "这个活动还没有上传社群二维码。上传后刷新页面即可看到。",
        actions: [{ label: "返回上一页", back: true }],
      });
    }
    const upstream = await downloadMedia(qr.token);
    if (!upstream.ok) {
      return errorPage({
        status: 502,
        title: "二维码暂时打不开",
        message: "文件服务暂时没有响应。稍等片刻后重试；如果多次尝试仍打不开，可联系运营处理。",
        actions: [
          { label: "重试", reload: true },
          { label: "返回上一页", back: true },
        ],
      });
    }
    return new Response(upstream.body, {
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "image/png",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(qr.name || "community-qr.png")}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return errorPage({
      status: 502,
      title: "暂时无法读取二维码",
      message: "资料服务暂时没有响应，可能是网络波动。稍等片刻后重试，通常就能打开。",
      actions: [
        { label: "重试", reload: true },
        { label: "返回上一页", back: true },
      ],
    });
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const donor = searchParams.get("donor")?.trim();
  const kind = searchParams.get("kind");
  const id = searchParams.get("id")?.trim();

  if (!id || (kind !== "record" && kind !== "material" && kind !== "activity-qr")) {
    return errorPage({
      status: 400,
      title: "请求不完整",
      message: "这个文件链接缺少必要信息，请回到空间后重新打开。",
      actions: [{ label: "返回我的空间", href: "/" }],
    });
  }

  // 活动社群二维码走独立的归属规则（报名成员），不校验 donor 参数。
  if (kind === "activity-qr") {
    return serveActivityQr(id);
  }

  if (!donor) {
    return errorPage({
      status: 400,
      title: "请求不完整",
      message: "这个文件链接缺少必要信息，请回到空间后重新打开。",
      actions: [{ label: "返回我的空间", href: "/" }],
    });
  }

  const sessionDonor = await getDonorId();
  if (!sessionDonor) {
    return errorPage({
      status: 401,
      title: "登录状态已失效",
      message: "为了保护你的信息，需要重新登录后才能获取文件。",
      actions: [{ label: "去登录", href: "/login?error=expired" }],
    });
  }
  if (sessionDonor !== donor) {
    return errorPage({
      status: 403,
      title: "无法打开该文件",
      message: "这个文件不属于当前身份的空间。请确认使用的是自己的入口，或返回自己的空间查看。",
      actions: [{ label: "返回我的空间", href: "/" }],
    });
  }

  let file;
  try {
    const data = await fetchDonorData(donor);
    // 仍在使用初始密码时禁止下载附件，保证强制改密在服务端生效。
    if (data.needPasswordChange) {
      return errorPage({
        status: 403,
        title: "请先修改密码",
        message: "你正在使用初始密码，为了保护你的资料，请先设置新密码。",
        actions: [{ label: "去修改密码", href: "/change-password" }],
      });
    }
    file =
      kind === "record"
        ? data.records.find((record) => record.id === id && record.fileToken)
        : data.materials.find((material) => material.id === id && material.fileToken);
  } catch {
    return errorPage({
      status: 502,
      title: "暂时无法读取文件",
      message: "资料服务暂时没有响应，可能是网络波动。稍等片刻后重试，通常就能打开。",
      actions: [
        { label: "重试", reload: true },
        { label: "返回上一页", back: true },
      ],
    });
  }

  if (!file) {
    return errorPage({
      status: 404,
      title: "文件暂未提供",
      message: "这条记录还没有可获取的文件。文件上传后，刷新页面即可看到；如有疑问可联系运营核实。",
      actions: [
        { label: "刷新重试", reload: true },
        { label: "返回上一页", back: true },
      ],
    });
  }

  const upstream = await downloadMedia(file.fileToken);
  if (!upstream.ok) {
    return errorPage({
      status: 502,
      title: "文件暂时打不开",
      message: "文件服务暂时没有响应。稍等片刻后重试；如果多次尝试仍打不开，可联系运营补发。",
      actions: [
        { label: "重试", reload: true },
        { label: "返回上一页", back: true },
      ],
    });
  }

  const fileName = file.fileName || "file.pdf";
  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "application/octet-stream",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
