const scores = { weekly: "mahjong_weekly", total: "mahjong_total" };
const pageSize = 7;
const canvas = wx.getSharedCanvas();
let generation = 0;
let entries = [];
let page = 0;
let message = "";
let preview = false;
let ownRank;
let rankLoaded = false;

function drawPreview(context) {
    const row = (rank, name, score, top, highlighted) => {
        context.fillStyle = highlighted ? "#e4f0bc" : "#f4e6bf";
        context.fillRect(12, top, 536, 50);
        context.fillStyle = "#173d29";
        context.textAlign = "center";
        context.fillText(String(rank), 52, top + 25);
        context.textAlign = "left";
        context.fillText(name, 90, top + 25, 322);
        context.textAlign = "right";
        context.fillText(String(score), 519, top + 25, 90);
    };
    for (const [index, entry] of entries.slice(0, 3).entries()) {
        row(
            index + 1,
            entry.nickname + (entry.self ? "（我）" : ""),
            entry.score,
            12 + index * 62,
            entry.self,
        );
    }
    if (message) {
        context.fillStyle = "#fff5de";
        context.textAlign = "center";
        context.fillText(message, 280, 104, 520);
    }
    const own = ownRank === undefined ? undefined : entries[ownRank - 1];
    row(
        ownRank ?? "—",
        own ? "我的排名" : rankLoaded ? "我的排名 · 未上榜" : "我的排名",
        own?.score ?? "—",
        249,
        true,
    );
}

async function ownEntry(data) {
    const flagged = data.find((entry) => entry.isSelfUser === true);
    if (flagged || !wx.getUserInfo) return flagged;
    const profile = await new Promise((resolve) => {
        try {
            wx.getUserInfo({
                openIdList: ["selfOpenId"],
                success: ({ data }) => resolve(data?.[0]),
                fail: () => resolve(undefined),
            });
        } catch {
            resolve(undefined);
        }
    });
    const id = profile?.openid ?? profile?.openId;
    const identified =
        id && data.find((entry) => (entry.openid ?? entry.openId) === id);
    if (identified) return identified;
    const matches = data.filter(
        (entry) =>
            profile?.avatarUrl &&
            entry.avatarUrl === profile.avatarUrl &&
            entry.nickname === (profile.nickName ?? profile.nickname),
    );
    return matches.length === 1 ? matches[0] : undefined;
}

function draw() {
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.scale(canvas.width / 560, canvas.height / (preview ? 330 : 490));
    context.textBaseline = "middle";
    context.font = "26px sans-serif";
    context.fillStyle = "#fff5de";
    if (preview) {
        drawPreview(context);
        context.restore();
        return;
    }
    if (message) {
        context.textAlign = "center";
        context.fillText(message, 280, 215, 520);
    }
    entries
        .slice(page * pageSize, (page + 1) * pageSize)
        .forEach((entry, index) => {
            const y = 35 + index * 57;
            context.textAlign = "left";
            context.fillText(String(page * pageSize + index + 1), 24, y);
            context.fillText(entry.nickname, 95, y, 335);
            context.textAlign = "right";
            context.fillText(String(entry.score), 535, y, 90);
        });
    if (entries.length > pageSize) {
        context.textAlign = "center";
        context.fillText(
            page + 1 + " / " + Math.ceil(entries.length / pageSize),
            280,
            465,
        );
    }
    context.restore();
}

wx.onMessage(({ type, tab, week, step, status }) => {
    if (type === "WXDestroy" || type === "mahjong-rank-status") {
        generation++;
        entries = [];
        page = 0;
        preview = false;
        message = type === "mahjong-rank-status" ? status || "" : "";
        draw();
        return;
    }
    if (type === "engine" || type === "WXRender") {
        draw();
        return;
    }
    if (type === "mahjong-rank-page" && !preview) {
        page = Math.max(
            0,
            Math.min(page + step, Math.ceil(entries.length / pageSize) - 1),
        );
        draw();
        return;
    }
    if (type !== "mahjong-rank" && type !== "mahjong-rank-preview") return;
    const request = ++generation;
    preview = type === "mahjong-rank-preview";
    if (preview) tab = "weekly";
    const key = scores[tab];
    ownRank = undefined;
    rankLoaded = false;
    page = 0;
    entries = [];
    message = "正在读取好友榜";
    draw();
    wx.getFriendCloudStorage({
        keyList: [key],
        success: async ({ data }) => {
            if (request !== generation) return;
            const own = preview ? await ownEntry(data) : undefined;
            if (request !== generation) return;
            entries = data
                .flatMap((entry) => {
                    const { nickname, KVDataList } = entry;
                    try {
                        const value = JSON.parse(
                            KVDataList.find((item) => item.key === key)
                                ?.value ?? "{}",
                        );
                        return Number.isSafeInteger(value.score) &&
                            value.score > 0 &&
                            (tab === "total" || value.week === week)
                            ? [
                                  {
                                      nickname: nickname || "微信好友",
                                      score: value.score,
                                      self: entry === own,
                                  },
                              ]
                            : [];
                    } catch {
                        return [];
                    }
                })
                .sort((first, second) => second.score - first.score);
            const ownIndex = entries.findIndex((entry) => entry.self);
            ownRank = ownIndex < 0 ? undefined : ownIndex + 1;
            rankLoaded = Boolean(own) || entries.length === 0;
            message = entries.length ? "" : "暂无好友清台记录";
            draw();
        },
        fail: () => {
            if (request !== generation) return;
            message = preview
                ? "好友榜暂不可用，轻触重试"
                : "好友榜读取失败，请刷新";
            draw();
        },
    });
});
