// 微信小游戏开放数据域：绘制好友周榜与历史榜。
// 主域通过 wx.getOpenDataContext().postMessage 发送 show-week / show-history / show-preview。
const WEEK_KEY = "mgrank";
const TOTAL_KEY = "mgrank_total";
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ROWS = 5;

let mode = "week";
let status = "loading";
let entries = [];
let requestId = 0;
let weeklyQueue = Promise.resolve();
const avatars = new Map();

function weekStart(timestampMs) {
    const date = new Date(timestampMs + 8 * 60 * 60 * 1000);
    const day = date.getUTCDay() || 7;
    return (
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) -
        (day - 1) * DAY_MS
    );
}

function readWeeklyRecord(values, now = Date.now()) {
    try {
        const value = JSON.parse(
            values.find(({ key }) => key === WEEK_KEY)?.value ?? "{}",
        );
        const { score, update_time: updated } = value.wxgame;
        if (
            Number.isSafeInteger(score) &&
            score > 0 &&
            weekStart(updated * 1000) === weekStart(now)
        ) {
            return { score, sources: value.sources ?? {} };
        }
    } catch {
        // 此账号本周没有有效成绩。
    }
    return { score: 0, sources: {} };
}

function currentWeek(now) {
    return new Date(weekStart(now)).toISOString().slice(0, 10);
}

async function submitWeekly({
    weekKey,
    sourceId,
    previousScore,
    contribution,
}) {
    if (
        !/^[a-z0-9-]{16,80}$/.test(sourceId) ||
        !Number.isSafeInteger(previousScore) ||
        previousScore < 0 ||
        !Number.isSafeInteger(contribution) ||
        contribution <= 0 ||
        weekKey !== currentWeek(Date.now())
    )
        return;

    const values = await new Promise((resolve, reject) => {
        wx.getUserCloudStorage({
            keyList: [WEEK_KEY],
            success: ({ KVDataList }) => resolve(KVDataList ?? []),
            fail: reject,
        });
    });
    const now = Date.now();
    if (weekKey !== currentWeek(now)) return;
    const remote = readWeeklyRecord(values, now);
    // 同一来源只提交尚未计入远端的差额，读到已生效但回调失败的写入也可安全重试。
    const acknowledged = remote.sources[sourceId] ?? 0;
    if (contribution <= acknowledged) return;
    const score =
        Math.max(remote.score, previousScore) + contribution - acknowledged;
    if (!Number.isSafeInteger(score)) return;

    await new Promise((resolve, reject) => {
        wx.setUserCloudStorage({
            KVDataList: [
                {
                    key: WEEK_KEY,
                    value: JSON.stringify({
                        wxgame: { score, update_time: Math.floor(now / 1000) },
                        sources: {
                            ...remote.sources,
                            [sourceId]: contribution,
                        },
                    }),
                },
            ],
            success: resolve,
            fail: reject,
        });
    });
    if (mode !== "history" && requestId > 0) requestRanking();
}

function readWeekly(values) {
    return readWeeklyRecord(values).score;
}

function readTotal(values) {
    try {
        const { score } = JSON.parse(
            values.find(({ key }) => key === TOTAL_KEY)?.value ?? "{}",
        ).wxgame;
        return Number.isSafeInteger(score) && score >= 0 ? score : 0;
    } catch {
        return 0;
    }
}

function toEntries(data, history) {
    return data
        .map((entry) => ({
            name: entry.nickname || "微信玩家",
            avatar: entry.avatarUrl,
            self: entry.isSelfUser === true,
            score: history
                ? readTotal(entry.KVDataList ?? [])
                : readWeekly(entry.KVDataList ?? []),
        }))
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score);
}

function requestRanking() {
    const history = mode === "history";
    const version = ++requestId;
    status = "loading";
    draw();
    wx.getFriendCloudStorage({
        keyList: [history ? TOTAL_KEY : WEEK_KEY],
        success: ({ data }) => {
            if (version !== requestId) return;
            status = "ready";
            entries = toEntries(data ?? [], history);
            draw();
        },
        fail: () => {
            if (version !== requestId) return;
            status = "failed";
            draw();
        },
    });
}

function roundRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + width, y, x + width, y + height, r);
    context.arcTo(x + width, y + height, x, y + height, r);
    context.arcTo(x, y + height, x, y, r);
    context.arcTo(x, y, x + width, y, r);
    context.closePath();
}

function loadAvatar(url, redraw) {
    if (!url || typeof wx.createImage !== "function") return null;
    let record = avatars.get(url);
    if (record === undefined) {
        const image = wx.createImage();
        record = { image, loaded: false };
        image.onload = () => {
            record.loaded = true;
            redraw();
        };
        image.src = url;
        avatars.set(url, record);
    }
    return record.loaded ? record.image : null;
}

function drawAvatar(context, image, x, y, size) {
    context.save();
    context.beginPath();
    context.arc(x, y, size / 2, 0, Math.PI * 2);
    context.clip();
    context.drawImage(image, x - size / 2, y - size / 2, size, size);
    context.restore();
    context.beginPath();
    context.arc(x, y, size / 2, 0, Math.PI * 2);
    context.strokeStyle = "#F0E0CC";
    context.lineWidth = Math.max(1, size * 0.05);
    context.stroke();
}

function drawText(text, x, y, size, align, color, bold) {
    const context = wx.getSharedCanvas().getContext("2d");
    context.textAlign = align;
    context.textBaseline = "middle";
    context.font = `${bold ? "bold " : ""}${size}px sans-serif`;
    context.fillStyle = color;
    context.fillText(text, x, y);
}

function draw() {
    const canvas = wx.getSharedCanvas();
    const context = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;
    context.clearRect(0, 0, width, height);
    if (width <= 0 || height <= 0) return;

    if (status === "loading") {
        drawText(
            "正在加载好友榜…",
            width / 2,
            height / 2,
            height * 0.09,
            "center",
            "#6B5E52",
            true,
        );
        return;
    }
    if (status === "failed") {
        drawText(
            mode === "preview" ? "排行加载失败" : "加载失败，请重新打开",
            width / 2,
            height / 2,
            height * 0.09,
            "center",
            "#6B5E52",
            true,
        );
        return;
    }
    const visible = entries.slice(0, mode === "preview" ? 3 : MAX_ROWS);
    if (visible.length === 0) {
        drawText(
            mode === "history" ? "暂无累计上榜好友" : "本周暂无上榜好友",
            width / 2,
            height / 2,
            height * 0.09,
            "center",
            "#6B5E52",
            true,
        );
        return;
    }

    const rows = mode === "preview" ? 3 : MAX_ROWS;
    const rowHeight = height / rows;
    const avatarSize = rowHeight * 0.62;
    const avatarX = width * 0.15;
    const fontSize = rowHeight * 0.3;
    visible.forEach((entry, index) => {
        const centerY = rowHeight * (index + 0.5);
        const top = centerY - rowHeight / 2 + rowHeight * 0.08;
        context.fillStyle = entry.self ? "#FFF1E3" : "#FAF7F2";
        roundRect(
            context,
            width * 0.012,
            top,
            width * 0.976,
            rowHeight * 0.84,
            rowHeight * 0.16,
        );
        context.fill();

        drawText(
            `${index + 1}`,
            width * 0.055,
            centerY,
            fontSize,
            "center",
            entry.self ? "#FF7A00" : "#7A6A57",
            true,
        );
        const image = loadAvatar(entry.avatar, draw);
        if (image) {
            drawAvatar(context, image, avatarX, centerY, avatarSize);
        } else {
            context.beginPath();
            context.arc(avatarX, centerY, avatarSize / 2, 0, Math.PI * 2);
            context.fillStyle = "#E8F1F8";
            context.fill();
            drawText(
                Array.from(entry.name)[0] ?? "?",
                avatarX,
                centerY,
                fontSize * 0.85,
                "center",
                "#4A7EA8",
                true,
            );
        }
        drawText(
            entry.name,
            width * 0.25,
            centerY,
            fontSize,
            "left",
            "#1F1F1F",
            true,
        );
        drawText(
            `${entry.score} 分`,
            width * 0.95,
            centerY,
            fontSize,
            "right",
            entry.self ? "#FF7A00" : "#1F1F1F",
            true,
        );
    });
}

wx.onMessage((message) => {
    const action = message?.action;
    if (action === "sync-week") {
        weeklyQueue = weeklyQueue
            .then(() => submitWeekly(message))
            .catch(() => {
                // 下次主域发送本机累计时重试。
            });
    } else if (action === "show-week") {
        mode = "week";
        requestRanking();
    } else if (action === "show-history") {
        mode = "history";
        requestRanking();
    } else if (action === "show-preview") {
        mode = "preview";
        requestRanking();
    }
});
