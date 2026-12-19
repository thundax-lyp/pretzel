// 微信小游戏开放数据域：绘制好友周榜与历史榜。
// 主域通过 wx.getOpenDataContext().postMessage 发送 show-week / show-history / show-preview。
const WEEK_KEY = "mgrank";
const TOTAL_KEY = "mgrank_total";
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ROWS = 5;
const SELF_ROW_HEIGHT = 112;
const PREVIEW_SELF_ROW_HEIGHT = 96;
const SELF_ROW_GAP = 28;
// 历史榜好友超过一页时在自身行上方插入翻页条；主域把箭头点击转发为 rank-page 消息。
const PAGE_SIZE = MAX_ROWS;
const PAGE_STRIP_HEIGHT = 56;
const PREVIEW_SELF_ROW_GAP = 14;
// 好友读取失败后的重试次数与间隔：弱网或并发被拒时保留加载态再试，避免直接显示失败。
const RANKING_RETRIES = 2;
const RANKING_RETRY_DELAY_MS = 350;
// 等待本机周榜写分的最长时间；写分卡住时仍按已存数据读榜。
const WRITE_WAIT_MS = 1500;
// 隐私授权未完成时重试没有意义：这些错误码分别对应用户未同意、未声明该项信息、后台未声明任何信息。
const PRIVACY_ERRNOS = [104, 112, 1000, 1025, 1026];

let mode = "week";
let status = "loading";
let privacyBlocked = false;
// 限频失败时单独提示：继续立即重试只会延长限频窗口。
let frequencyBlocked = false;
// 隐私失败时把错误码带到界面上，便于区分「用户拒绝」与「后台未声明接口」。
let privacyCode = "";
let entries = [];
let selfEntry = null;
// 历史榜当前页码（1 起）；每次打开榜单重置，数据刷新后钳制到有效范围。
let page = 1;
let requestId = 0;
let weeklyQueue = Promise.resolve();
let rankingQueue = Promise.resolve();
let redrawTimer = null;
let redrawAttempts = 0;
let canvasWarned = false;
const avatars = new Map();
// 画布由主域 SubContextView 创建，首帧前宽高可能还是 0；此时最多重绘 20 次（约 2 秒）。
const REDRAW_DELAY_MS = 100;
const REDRAW_LIMIT = 20;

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

// 自己未上榜时仍显示本机分数；该接口只能在开放数据域调用，主域不参与读取。
function readSelfScore(history) {
    return new Promise((resolve) => {
        if (typeof wx.getUserCloudStorage !== "function") {
            resolve(0);
            return;
        }
        const key = history ? TOTAL_KEY : WEEK_KEY;
        try {
            wx.getUserCloudStorage({
                keyList: [key],
                success: ({ KVDataList } = {}) => {
                    const values = Array.isArray(KVDataList) ? KVDataList : [];
                    resolve(history ? readTotal(values) : readWeekly(values));
                },
                fail: () => resolve(0),
            });
        } catch {
            resolve(0);
        }
    });
}

function toEntries(data, history) {
    return data
        .filter((entry) => typeof entry === "object" && entry !== null)
        .map((entry) => ({
            id: entry.openid ?? entry.openId,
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

// isSelfUser 在部分基础库的返回体里不存在，此时用自己 openId 或资料兜底识别。
function readSelfInfo() {
    return new Promise((resolve) => {
        if (typeof wx.getUserInfo !== "function") {
            resolve(null);
            return;
        }
        try {
            wx.getUserInfo({
                openIdList: ["selfOpenId"],
                success: ({ data } = {}) =>
                    resolve(Array.isArray(data) ? (data[0] ?? null) : null),
                fail: () => resolve(null),
            });
        } catch {
            resolve(null);
        }
    });
}

function markSelf(list, info) {
    if (typeof info !== "object" || info === null) return;
    const openId = info.openId ?? info.openid;
    if (openId) {
        const matched = list.find((entry) => entry.id === openId);
        if (matched !== undefined) {
            matched.self = true;
            return;
        }
    }
    const name = info.nickName ?? info.nickname;
    if (!info.avatarUrl || !name) return;
    const matches = list.filter(
        (entry) => entry.avatar === info.avatarUrl && entry.name === name,
    );
    if (matches.length === 1) matches[0].self = true;
}

async function settleEntries(data, history, version) {
    try {
        if (version !== requestId) return;
        const list = toEntries(data, history);
        let info = null;
        if (!list.some((entry) => entry.self)) {
            info = await readSelfInfo();
            if (version !== requestId) return;
            markSelf(list, info);
        }
        const selfIndex = list.findIndex((entry) => entry.self);
        let nextSelfEntry;
        if (selfIndex >= 0) {
            nextSelfEntry = { ...list[selfIndex], rank: selfIndex + 1 };
        } else {
            const score = await readSelfScore(history);
            if (version !== requestId) return;
            nextSelfEntry = {
                name: info?.nickName ?? info?.nickname ?? "我",
                avatar: info?.avatarUrl,
                score,
                rank: null,
            };
        }
        status = "ready";
        privacyBlocked = false;
        privacyCode = "";
        frequencyBlocked = false;
        entries = list;
        // 榜单数据刷新后页码可能超出范围（如好友清空后重新入榜），钳制到有效页。
        page = Math.min(page, pageCount());
        selfEntry = nextSelfEntry;
        warn("ranking ready", data.length, list.length);
        draw();
    } catch (error) {
        // 单条数据异常或画布不可用都不能卡住队列，否则后续打开会一直空白。
        warn("settle entries failed", error);
        if (version === requestId) {
            status = "failed";
            draw();
        }
    }
}

function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function warn(...args) {
    if (typeof console !== "object" || console === null) return;
    if (typeof console.warn !== "function") return;
    console.warn("[rank]", ...args);
}

function isPrivacyError(error) {
    if (typeof error !== "object" || error === null) return false;
    if (PRIVACY_ERRNOS.includes(error.errno)) return true;
    return typeof error.errMsg === "string" && error.errMsg.includes("privacy");
}

// getFriendCloudStorage 有调用频率限制（开发者工具上配额更紧），errCode -13000 表示被限频。
function isFrequencyError(error) {
    if (typeof error !== "object" || error === null) return false;
    if (error.errCode === -13000 || error.errno === -13000) return true;
    return (
        typeof error.errMsg === "string" &&
        error.errMsg.includes("frequency limit")
    );
}

function errorCodeLabel(error) {
    if (typeof error !== "object" || error === null) return "";
    const code = error.errno;
    return Number.isInteger(code) ? `（错误码 ${code}）` : "";
}

function fetchFriends(history, version, retries) {
    return new Promise((resolve) => {
        if (typeof wx.getFriendCloudStorage !== "function") {
            warn("getFriendCloudStorage is unavailable in this environment");
            status = "failed";
            draw();
            resolve();
            return;
        }
        wx.getFriendCloudStorage({
            keyList: [history ? TOTAL_KEY : WEEK_KEY],
            success: ({ data } = {}) => {
                // 识别自己可能需要一次异步 getUserInfo，完成后再结束本次读取。
                void settleEntries(
                    Array.isArray(data) ? data : [],
                    history,
                    version,
                ).finally(resolve);
            },
            fail: (error) => {
                warn("getFriendCloudStorage failed", error);
                if (version !== requestId) {
                    resolve();
                    return;
                }
                if (isPrivacyError(error)) {
                    // 隐私授权失败由主域负责再次申请，这里直接提示，不再重试。
                    privacyBlocked = true;
                    privacyCode = errorCodeLabel(error);
                    status = "failed";
                    draw();
                    resolve();
                    return;
                }
                if (isFrequencyError(error)) {
                    // 限频后立即重试会被继续拒绝并延长限频窗口，快速失败并提示稍后再试。
                    frequencyBlocked = true;
                    status = "failed";
                    draw();
                    resolve();
                    return;
                }
                if (retries > 0) {
                    setTimeout(
                        () =>
                            resolve(
                                fetchFriends(history, version, retries - 1),
                            ),
                        RANKING_RETRY_DELAY_MS,
                    );
                    return;
                }
                status = "failed";
                draw();
                resolve();
            },
        });
    });
}

// 开放数据域同时只允许一个 getFriendCloudStorage 在飞，否则后到的调用直接失败；
// 因此所有展示请求串行执行，只保留最新版本的结果，旧请求返回后直接丢弃。
function requestRanking(version) {
    rankingQueue = rankingQueue
        .then(() => {
            if (version !== requestId) return;
            return fetchFriends(mode === "history", version, RANKING_RETRIES);
        })
        .catch(() => {
            if (version === requestId) {
                status = "failed";
                draw();
            }
        });
    return rankingQueue;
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

function pageCount() {
    return Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
}

// 历史榜翻页：越界钳制；单页或非历史榜时忽略，主域的点击热区在无翻页条时也照常转发。
function changePage(delta) {
    const pages = pageCount();
    if (mode !== "history" || pages <= 1) return;
    const next = Math.min(Math.max(page + delta, 1), pages);
    if (next === page) return;
    page = next;
    draw();
}

function drawPageArrow(context, x, y, enabled, forward) {
    context.beginPath();
    context.arc(x, y, 26, 0, Math.PI * 2);
    context.fillStyle = enabled ? "#FF7A00" : "#EFE6D9";
    context.fill();
    context.beginPath();
    if (forward) {
        context.moveTo(x - 5, y - 12);
        context.lineTo(x + 6, y);
        context.lineTo(x - 5, y + 12);
    } else {
        context.moveTo(x + 5, y - 12);
        context.lineTo(x - 6, y);
        context.lineTo(x + 5, y + 12);
    }
    context.strokeStyle = enabled ? "#FFFFFF" : "#B9A992";
    context.lineWidth = 5;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.stroke();
}

function drawPageStrip(context, width, height, pages) {
    const stripY =
        height - SELF_ROW_HEIGHT - SELF_ROW_GAP - PAGE_STRIP_HEIGHT / 2;
    drawPageArrow(context, width * 0.16, stripY, page > 1, false);
    drawPageArrow(context, width * 0.84, stripY, page < pages, true);
    drawText(
        `${page} / ${pages} 页`,
        width / 2,
        stripY,
        28,
        "center",
        "#6B5E52",
        true,
    );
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

function scheduleRedraw() {
    if (redrawTimer !== null || redrawAttempts >= REDRAW_LIMIT) return;
    redrawAttempts += 1;
    redrawTimer = setTimeout(() => {
        redrawTimer = null;
        draw();
    }, REDRAW_DELAY_MS);
}

function drawFixedSelfRow(context, width, height) {
    if (selfEntry === null) return;
    const preview = mode === "preview";
    const rowHeight = preview ? PREVIEW_SELF_ROW_HEIGHT : SELF_ROW_HEIGHT;
    const top = height - rowHeight;
    const centerY = top + rowHeight / 2;
    if (!preview) {
        context.beginPath();
        context.moveTo(0, top - 16);
        context.lineTo(width, top - 16);
        context.strokeStyle = "#E9DFD2";
        context.lineWidth = 1;
        context.stroke();
    }

    context.fillStyle = "#FFF1E3";
    context.strokeStyle = "#FF7A00";
    context.lineWidth = 2;
    roundRect(context, width * 0.012, top, width * 0.976, rowHeight, 18);
    context.fill();
    context.stroke();

    const fontSize = 34;
    drawText(
        selfEntry.rank === null ? "—" : `${selfEntry.rank}`,
        width * 0.055,
        centerY,
        32,
        "center",
        "#C97A00",
        true,
    );
    const avatarX = width * 0.15;
    const avatarSize = preview ? 64 : 76;
    const image = loadAvatar(selfEntry.avatar, draw);
    if (image) {
        drawAvatar(context, image, avatarX, centerY, avatarSize);
    } else {
        context.beginPath();
        context.arc(avatarX, centerY, avatarSize / 2, 0, Math.PI * 2);
        context.fillStyle = "#FFFFFF";
        context.fill();
        context.strokeStyle = "#FFD3A6";
        context.lineWidth = 2;
        context.stroke();
        drawText(
            Array.from(selfEntry.name)[0] ?? "我",
            avatarX,
            centerY,
            fontSize * 0.85,
            "center",
            "#C97A00",
            true,
        );
    }
    drawText(
        selfEntry.name,
        width * 0.25,
        centerY,
        fontSize,
        "left",
        "#1F1F1F",
        true,
    );
    drawText(
        `${selfEntry.score} 分`,
        width * 0.95,
        centerY,
        fontSize,
        "right",
        "#C97A00",
        true,
    );
}

function draw() {
    let canvas = null;
    try {
        canvas = wx.getSharedCanvas();
    } catch {
        canvas = null;
    }
    const width = canvas === null ? 0 : canvas.width;
    const height = canvas === null ? 0 : canvas.height;
    // 画布尺寸由主域 SubContextView 决定，首帧前可能仍为 0，此时延时重绘而不是直接放弃。
    if (!(width > 0) || !(height > 0)) {
        if (redrawAttempts >= REDRAW_LIMIT && !canvasWarned) {
            canvasWarned = true;
            warn("shared canvas is still empty", width, height);
        }
        scheduleRedraw();
        return;
    }
    redrawAttempts = 0;
    canvasWarned = false;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, width, height);
    const preview = mode === "preview";
    const pages = pageCount();
    const paginated = mode === "history" && pages > 1;
    const strip = paginated ? PAGE_STRIP_HEIGHT : 0;
    const listHeight =
        height -
        (preview ? PREVIEW_SELF_ROW_HEIGHT : SELF_ROW_HEIGHT) -
        (preview ? PREVIEW_SELF_ROW_GAP : SELF_ROW_GAP) -
        strip;

    if (status === "loading") {
        drawText(
            "正在加载好友榜…",
            width / 2,
            listHeight / 2,
            listHeight * 0.09,
            "center",
            "#6B5E52",
            true,
        );
        return;
    }
    if (status === "failed") {
        const text = privacyBlocked
            ? `需要同意隐私授权后查看好友榜${privacyCode}`
            : frequencyBlocked
              ? "好友数据刷新太频繁，请稍后再试"
              : mode === "preview"
                ? "排行加载失败"
                : "加载失败，请重新打开";
        drawText(
            text,
            width / 2,
            listHeight / 2,
            listHeight * 0.09,
            "center",
            "#6B5E52",
            true,
        );
        return;
    }
    const rows = preview ? 3 : MAX_ROWS;
    const start = mode === "history" ? (page - 1) * PAGE_SIZE : 0;
    const visible = entries.slice(start, start + rows);
    if (visible.length === 0) {
        drawText(
            mode === "history" ? "暂无累计上榜好友" : "本周暂无上榜好友",
            width / 2,
            listHeight / 2,
            listHeight * 0.09,
            "center",
            "#6B5E52",
            true,
        );
    }

    const rowHeight = listHeight / rows;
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
            `${start + index + 1}`,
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
    if (paginated) drawPageStrip(context, width, height, pages);
    drawFixedSelfRow(context, width, height);
}

function showRanking(nextMode) {
    mode = nextMode;
    const version = ++requestId;
    status = "loading";
    privacyBlocked = false;
    frequencyBlocked = false;
    selfEntry = null;
    page = 1;
    redrawAttempts = 0;
    draw();
    // 打开榜单前等待已接收的周榜写分，避免重复进入时读回旧成绩；
    // 写分在弱网卡住时按超时继续读榜，不让榜单停在加载态。
    void Promise.race([weeklyQueue, wait(WRITE_WAIT_MS)]).then(() => {
        if (version === requestId) requestRanking(version);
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
        showRanking("week");
    } else if (action === "show-history") {
        showRanking("history");
    } else if (action === "show-preview") {
        showRanking("preview");
    } else if (action === "rank-page") {
        const delta = Number(message.delta);
        if (Number.isInteger(delta) && delta !== 0) changePage(delta);
    }
});
