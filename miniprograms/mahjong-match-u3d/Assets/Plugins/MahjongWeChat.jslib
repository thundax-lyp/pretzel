mergeInto(LibraryManager.library, {
    MahjongSettingsService__deps: ['$MahjongPlatform'],
    MahjongSettingsService: function (privacy) {
        var api = privacy ? wx.openPrivacyContract : wx.openCustomerServiceConversation;
        MahjongPlatform.settingsError = false;
        if (!api) return 0;
        try {
            api.call(wx, { fail: function () { MahjongPlatform.settingsError = true; } });
        } catch (_) {
            MahjongPlatform.settingsError = true;
        }
        return 1;
    },
    MahjongSettingsServiceFailed__deps: ['$MahjongPlatform'],
    MahjongSettingsServiceFailed: function () {
        var failed = MahjongPlatform.settingsError;
        MahjongPlatform.settingsError = false;
        return failed ? 1 : 0;
    },
    MahjongFeedback__deps: ['$MahjongPlatform'],
    MahjongFeedback: function (x, y, width, height) {
        if (!wx.createFeedbackButton || !wx.getWindowInfo) return 0;
        try {
            var windowInfo = wx.getWindowInfo();
            var button = wx.createFeedbackButton({
                type: 'text',
                text: '',
                style: {
                    left: x * windowInfo.windowWidth, top: y * windowInfo.windowHeight,
                    width: width * windowInfo.windowWidth, height: height * windowInfo.windowHeight,
                    backgroundColor: 'rgba(0,0,0,0)', color: '#ffffff'
                }
            });
            if (!button) return 0;
            MahjongPlatform.feedback = button;
            button.show();
            return 1;
        } catch (_) {
            if (MahjongPlatform.feedback) MahjongPlatform.feedback.destroy();
            MahjongPlatform.feedback = null;
            return 0;
        }
    },
    MahjongFeedbackClose__deps: ['$MahjongPlatform'],
    MahjongFeedbackClose: function () {
        if (MahjongPlatform.feedback) MahjongPlatform.feedback.destroy();
        MahjongPlatform.feedback = null;
    },
    $MahjongPlatform: {
        statsKey: "mahjong-match.clear-stats",
        tutorialKey: "mahjong-match.tutorial-completed",
        request: 0,
        pending: null,

        canShareTool: function () {
            return !!(wx.shareAppMessage && wx.onShow && wx.offShow);
        },

        stats: function () {
            var week = Math.floor((Date.now() - (Date.UTC(1970, 0, 5) - 28800000)) / 604800000);
            try {
                var saved = JSON.parse(wx.getStorageSync(this.statsKey) || "{}");
                var total = Number.isSafeInteger(saved.total) && saved.total >= 0 ? saved.total : 0;
                var weekly = saved.week === week && Number.isSafeInteger(saved.weekly) && saved.weekly >= 0 ? saved.weekly : 0;
                return { week: week, total: total, weekly: weekly };
            } catch (_) {
                return { week: week, total: 0, weekly: 0 };
            }
        },

        post: function (message) {
            window.WXWASMSDK.WXDataContextPostMessage(message);
        },

        sync: function () {
            var self = this;
            self.pending = (self.pending || Promise.resolve()).then(function () {
                var stats = self.stats();
                if (!stats.total || !wx.setUserCloudStorage) return;
                return new Promise(function (resolve) {
                    try {
                        wx.setUserCloudStorage({
                            KVDataList: [
                                { key: "mahjong_weekly", value: JSON.stringify({ week: stats.week, score: stats.weekly }) },
                                { key: "mahjong_total", value: JSON.stringify({ score: stats.total }) }
                            ],
                            complete: resolve
                        });
                    } catch (_) { resolve(); }
                });
            });
            return self.pending;
        },

        tutorialDone: false
    },

    MahjongTutorialDone__deps: ["$MahjongPlatform"],
    MahjongTutorialDone: function () {
        if (MahjongPlatform.tutorialDone) return 1;
        try { return String(wx.getStorageSync(MahjongPlatform.tutorialKey)) === "1" ? 1 : 0; }
        catch (_) { return 0; }
    },

    MahjongFinishTutorial__deps: ["$MahjongPlatform"],
    MahjongFinishTutorial: function () {
        MahjongPlatform.tutorialDone = true;
        try { wx.setStorageSync(MahjongPlatform.tutorialKey, "1"); } catch (_) {}
    },

    MahjongRecordClear__deps: ["$MahjongPlatform"],
    MahjongRecordClear: function () {
        var stats = MahjongPlatform.stats();
        stats.weekly++;
        stats.total++;
        try {
            wx.setStorageSync(MahjongPlatform.statsKey, JSON.stringify(stats));
            MahjongPlatform.sync();
        } catch (_) {
            console.warn("Mahjong clear could not be stored");
        }
    },

    MahjongTotalClears__deps: ["$MahjongPlatform"],
    MahjongTotalClears: function () { return MahjongPlatform.stats().total; },

    MahjongCanShareTool__deps: ["$MahjongPlatform"],
    MahjongCanShareTool: function () { return MahjongPlatform.canShareTool() ? 1 : 0; },

    MahjongToolShareStart__deps: ["$MahjongPlatform"],
    MahjongToolShareStart: function () {
        var platform = MahjongPlatform;
        if (!platform.canShareTool() || platform.toolShare) return 0;
        var request = {
            returned: false,
            onShow: function () {
                if (platform.toolShare !== request || request.returned) return;
                request.returned = true;
                wx.offShow(request.onShow);
            }
        };
        platform.toolShare = request;
        try {
            wx.onShow(request.onShow);
            wx.shareAppMessage({ title: "三缺一吗 · 来挑战清台" });
            return 1;
        } catch (_) {
            platform.toolShare = null;
            if (!request.returned) wx.offShow(request.onShow);
            return 0;
        }
    },

    MahjongToolShareTakeReturn__deps: ["$MahjongPlatform"],
    MahjongToolShareTakeReturn: function () {
        var platform = MahjongPlatform;
        if (!platform.toolShare || !platform.toolShare.returned) return 0;
        platform.toolShare = null;
        return 1;
    },

    MahjongToolShareCancel__deps: ["$MahjongPlatform"],
    MahjongToolShareCancel: function () {
        var platform = MahjongPlatform;
        var request = platform.toolShare;
        platform.toolShare = null;
        if (request && !request.returned) wx.offShow(request.onShow);
    },

    MahjongShare: function () {
        try {
            wx.shareAppMessage({ title: "三缺一吗 · 来挑战清台" });
            return 1;
        } catch (_) { return 0; }
    },

    MahjongRank__deps: ["$MahjongPlatform"],
    MahjongRank: function (tab, preview) {
        var platform = MahjongPlatform;
        var request = ++platform.request;
        if (preview) {
            // Reuse the clear's queued write without writing again for each preview.
            (platform.pending || Promise.resolve()).then(function () {
                if (request !== platform.request) return;
                platform.post({ type: "mahjong-rank-preview", week: platform.stats().week });
            });
            return;
        }
        var success = function () {
            if (request !== platform.request) return;
            platform.sync().then(function () {
                if (request !== platform.request) return;
                platform.post({ type: "mahjong-rank", tab: tab === 0 ? "weekly" : "total", week: platform.stats().week });
            });
        };
        var fail = function () {
            if (request !== platform.request) return;
            platform.post({ type: "mahjong-rank-status", status: "请授权访问好友关系，或点刷新重试" });
        };
        platform.post({ type: "mahjong-rank-status", status: "正在读取好友榜" });
        try { wx.authorize({ scope: "scope.WxFriendInteraction", success: success, fail: fail }); }
        catch (_) { fail(); }
    },

    MahjongRankPage__deps: ["$MahjongPlatform"],
    MahjongRankPage: function (step) {
        MahjongPlatform.post({ type: "mahjong-rank-page", step: step });
    },

    MahjongRankClose__deps: ["$MahjongPlatform"],
    MahjongRankClose: function () { MahjongPlatform.request++; }
});
