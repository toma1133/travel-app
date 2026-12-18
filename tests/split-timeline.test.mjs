import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const Module = require("node:module");
const ts = require("typescript");
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cache = new Map();

function loadTs(file) {
    const filename = path.resolve(__dirname, "../", file);
    if (cache.has(filename)) return cache.get(filename).exports;
    const mod = new Module(filename, null);
    mod.filename = filename;
    mod.paths = Module._nodeModulePaths(path.dirname(filename));
    cache.set(filename, mod);
    mod.require = (request) =>
        request.startsWith(".")
            ? loadTs(
                  path.relative(
                      path.resolve(__dirname, ".."),
                      path.resolve(path.dirname(filename), request + ".ts")
                  )
              )
            : require(request);
    mod._compile(
        ts.transpileModule(fs.readFileSync(filename, "utf8"), {
            fileName: filename,
            compilerOptions: {
                module: ts.ModuleKind.CommonJS,
                esModuleInterop: true,
            },
        }).outputText,
        filename
    );
    return mod.exports;
}

const { buildAllMembersTimelineSegments } = loadTs(
    "src/utils/ItinerarySplitTimelineUtil.ts"
);

const day = {
    date: "2026-10-12",
    is_utc: false,
};

const memberOptions = [
    { userId: "u1", name: "我", isMe: true },
    { userId: "u2", name: "小明", isMe: false },
    { userId: "u3", name: "小華", isMe: false },
];

const memberNameMap = {
    u1: "我",
    u2: "小明",
    u3: "小華",
};

test("parallel split activities do not produce false delays and apply per-user transit overrides", () => {
    const activities = [
        {
            activityIndex: 0,
            time: "09:00",
            title: "飯店出發",
            desc: "",
            type: "hotel",
            linkId: "",
            duration: "30分鐘",
            transitMode: "train",
            transitDuration: "30分鐘",
            transitByUser: {
                u2: {
                    transitMode: "walk",
                    transitDuration: "15分鐘",
                },
            },
        },
        {
            activityIndex: 1,
            time: "10:00",
            title: "秋葉原",
            desc: "",
            type: "shop",
            linkId: "",
            duration: "1.5小時",
            transitMode: "train",
            transitDuration: "25分鐘",
            participantIds: ["u1"],
        },
        {
            activityIndex: 2,
            time: "10:00",
            title: "明治神宮",
            desc: "",
            type: "sight",
            linkId: "",
            duration: "2小時",
            transitMode: "train",
            transitDuration: "30分鐘",
            participantIds: ["u2"],
        },
        {
            activityIndex: 3,
            time: "12:30",
            title: "銀座午餐",
            desc: "",
            type: "food",
            linkId: "",
            duration: "1小時",
        },
    ];

    const result = buildAllMembersTimelineSegments(activities, day, {
        memberOptions: memberOptions.slice(0, 2),
        memberNameMap,
        currentUserId: "u1",
    });

    assert.equal(result.hasSplit, true);
    assert.equal(result.segments.length, 3);

    const firstShared = result.segments[0];
    assert.equal(firstShared.kind, "shared");
    assert.equal(firstShared.node.outgoingConnector, null);

    const splitSeg = result.segments[1];
    assert.equal(splitSeg.kind, "split");
    assert.equal(splitSeg.branches.length, 2);

    const branchA = splitSeg.branches[0];
    assert.equal(branchA.label, "我");
    assert.equal(branchA.includesMe, true);
    assert.equal(branchA.incomingConnector?.transit.mode, "train");
    assert.equal(branchA.incomingConnector?.transit.arrivalTime, "10:00");
    assert.equal(branchA.incomingConnector?.isLateConflict, false);
    assert.equal(branchA.stops[0].isDelayedFromPrev, false);
    assert.equal(branchA.stops[0].outgoingConnector?.isLateConflict, false);
    assert.equal(branchA.stops[0].outgoingConnector?.freeGapMinutes, 35);
    assert.equal(branchA.stops[0].outgoingConnector?.targetLabel, "會合：銀座午餐");
    assert.equal(branchA.regroupDelayMinutes, 0);

    const branchB = splitSeg.branches[1];
    assert.equal(branchB.label, "小明");
    assert.equal(branchB.incomingConnector?.transit.mode, "walk");
    assert.equal(branchB.incomingConnector?.transit.arrivalTime, "09:45");
    assert.equal(branchB.incomingConnector?.freeGapMinutes, 15);
    assert.equal(branchB.stops[0].isDelayedFromPrev, false);
    assert.equal(branchB.stops[0].outgoingConnector?.isLateConflict, false);
    assert.equal(branchB.regroupDelayMinutes, 0);

    const regroupShared = result.segments[2];
    assert.equal(regroupShared.kind, "shared");
    assert.equal(regroupShared.node.isDelayedFromPrev, false);
});

test("co-traveling members merge into one branch and unassigned member gets a direct branch", () => {
    const activities = [
        {
            activityIndex: 0,
            time: "09:00",
            title: "東京車站",
            desc: "",
            type: "transport",
            linkId: "",
            duration: "30分鐘",
            transitMode: "train",
            transitDuration: "20分鐘",
        },
        {
            activityIndex: 1,
            time: "10:00",
            title: "原宿逛街",
            desc: "",
            type: "shop",
            linkId: "",
            duration: "1小時",
            transitMode: "walk",
            transitDuration: "15分鐘",
            participantIds: ["u2", "u3"],
        },
        {
            activityIndex: 2,
            time: "11:15",
            title: "表參道咖啡",
            desc: "",
            type: "food",
            linkId: "",
            duration: "45分鐘",
            transitMode: "train",
            transitDuration: "20分鐘",
            participantIds: ["u2", "u3"],
        },
        {
            activityIndex: 3,
            time: "12:30",
            title: "澀谷會合",
            desc: "",
            type: "sight",
            linkId: "",
        },
    ];

    const result = buildAllMembersTimelineSegments(activities, day, {
        memberOptions,
        memberNameMap,
        currentUserId: "u1",
    });

    assert.equal(result.hasSplit, true);
    const splitSeg = result.segments[1];
    assert.equal(splitSeg.kind, "split");
    assert.equal(splitSeg.branches.length, 2);

    const coBranch = splitSeg.branches[0];
    assert.equal(coBranch.isDirect, false);
    assert.equal(coBranch.label, "小明、小華");
    assert.equal(coBranch.stops.length, 2);
    assert.equal(coBranch.stops[0].outgoingConnector?.isLateConflict, false);
    assert.equal(coBranch.stops[1].outgoingConnector?.targetLabel, "會合：澀谷會合");
    assert.equal(coBranch.regroupDelayMinutes, 0);

    const directBranch = splitSeg.branches[1];
    assert.equal(directBranch.isDirect, true);
    assert.equal(directBranch.label, "我");
    assert.equal(directBranch.stops.length, 0);
    assert.equal(directBranch.incomingConnector?.prefixLabel, "直達會合");
    assert.equal(directBranch.incomingConnector?.targetLabel, "會合：澀谷會合");
    assert.equal(directBranch.incomingConnector?.freeGapMinutes, 160);
});

test("late arrival from one branch flags that branch and annotates the regroup shared stop", () => {
    const activities = [
        {
            activityIndex: 0,
            time: "09:00",
            title: "集合點",
            desc: "",
            type: "sight",
            linkId: "",
            duration: "30分鐘",
            transitMode: "walk",
            transitDuration: "10分鐘",
        },
        {
            activityIndex: 1,
            time: "10:00",
            title: "路線A景點",
            desc: "",
            type: "sight",
            linkId: "",
            duration: "1小時",
            transitMode: "walk",
            transitDuration: "15分鐘",
            participantIds: ["u1"],
        },
        {
            activityIndex: 2,
            time: "10:00",
            title: "路線B遠方景點",
            desc: "",
            type: "sight",
            linkId: "",
            duration: "2小時",
            transitMode: "train",
            transitDuration: "45分鐘",
            participantIds: ["u2"],
        },
        {
            activityIndex: 3,
            time: "12:30",
            title: "會合餐廳",
            desc: "",
            type: "food",
            linkId: "",
        },
    ];

    const result = buildAllMembersTimelineSegments(activities, day, {
        memberOptions: memberOptions.slice(0, 2),
        memberNameMap,
        currentUserId: "u1",
    });

    const splitSeg = result.segments[1];
    assert.equal(splitSeg.kind, "split");
    const branchA = splitSeg.branches[0];
    const branchB = splitSeg.branches[1];

    assert.equal(branchA.regroupDelayMinutes, 0);
    assert.equal(branchA.stops[0].outgoingConnector?.isLateConflict, false);
    assert.equal(branchA.stops[0].outgoingConnector?.freeGapMinutes, 75);

    assert.equal(branchB.regroupDelayMinutes, 15);
    assert.equal(branchB.regroupArrivalTime, "12:45");
    assert.equal(branchB.stops[0].outgoingConnector?.isLateConflict, true);
    assert.equal(branchB.stops[0].outgoingConnector?.delayMinutes, 15);

    const regroupNode = result.segments[2];
    assert.equal(regroupNode.kind, "shared");
    assert.equal(regroupNode.node.isDelayedFromPrev, true);
    assert.equal(regroupNode.node.delayFromPrevMinutes, 15);
    assert.match(regroupNode.node.customDelayText || "", /小明.*12:45.*15 分/);
});

test("sub-split within a split block keeps continuous timelines per member", () => {
    const activities = [
        {
            activityIndex: 0,
            time: "10:00",
            title: "兩人同行站",
            desc: "",
            type: "sight",
            linkId: "",
            duration: "1小時",
            transitMode: "walk",
            transitDuration: "15分鐘",
            participantIds: ["u2", "u3"],
        },
        {
            activityIndex: 1,
            time: "11:15",
            title: "小明單獨站",
            desc: "",
            type: "shop",
            linkId: "",
            duration: "45分鐘",
            transitMode: "train",
            transitDuration: "20分鐘",
            participantIds: ["u2"],
        },
        {
            activityIndex: 2,
            time: "11:15",
            title: "小華單獨站",
            desc: "",
            type: "food",
            linkId: "",
            duration: "1小時",
            transitMode: "train",
            transitDuration: "15分鐘",
            participantIds: ["u3"],
        },
        {
            activityIndex: 3,
            time: "12:30",
            title: "全體會合",
            desc: "",
            type: "sight",
            linkId: "",
        },
    ];

    const result = buildAllMembersTimelineSegments(activities, day, {
        memberOptions,
        memberNameMap,
        currentUserId: "u1",
    });

    assert.equal(result.hasSplit, true);
    const splitSeg = result.segments[0];
    assert.equal(splitSeg.kind, "split");
    assert.equal(splitSeg.branches.length, 3);
    assert.equal(splitSeg.branches[0].isDirect, false);
    assert.equal(splitSeg.branches[0].stops.length, 2);
    assert.equal(splitSeg.branches[0].regroupDelayMinutes, 0);
    assert.equal(splitSeg.branches[1].isDirect, false);
    assert.equal(splitSeg.branches[1].stops.length, 2);
    assert.equal(splitSeg.branches[1].regroupDelayMinutes, 0);
    assert.equal(splitSeg.branches[2].isDirect, true);
});

test("days with only shared activities return hasSplit: false", () => {
    const activities = [
        {
            activityIndex: 0,
            time: "09:00",
            title: "共同景點",
            desc: "",
            type: "sight",
            linkId: "",
        },
        {
            activityIndex: 1,
            time: "11:00",
            title: "全員勾選景點",
            desc: "",
            type: "food",
            linkId: "",
            participantIds: ["u1", "u2", "u3"],
        },
    ];

    const result = buildAllMembersTimelineSegments(activities, day, {
        memberOptions,
        memberNameMap,
        currentUserId: "u1",
    });

    assert.equal(result.hasSplit, false);
    assert.equal(result.segments.length, 0);
});

test("three members split into two participant groups always merge into two routes even with per-user transit metadata", () => {
    const activities = [
        {
            activityIndex: 0,
            time: "09:00",
            title: "出發集合",
            desc: "",
            type: "hotel",
            linkId: "",
            duration: "30分鐘",
            transitMode: "train",
            transitDuration: "20分鐘",
            transitByUser: {
                u1: {
                    transitMode: "train",
                    transitDuration: "20分鐘",
                    transitDetails: {},
                },
            },
        },
        {
            activityIndex: 1,
            time: "10:00",
            title: "第一組景點",
            desc: "",
            type: "sight",
            linkId: "",
            duration: "1.5小時",
            participantIds: ["u1", "u2"],
        },
        {
            activityIndex: 2,
            time: "10:00",
            title: "第二組景點",
            desc: "",
            type: "shop",
            linkId: "",
            duration: "1.5小時",
            participantIds: ["u3"],
        },
        {
            activityIndex: 3,
            time: "12:00",
            title: "全體午餐",
            desc: "",
            type: "food",
            linkId: "",
        },
    ];

    const result = buildAllMembersTimelineSegments(activities, day, {
        memberOptions,
        memberNameMap,
        currentUserId: "u1",
    });

    assert.equal(result.hasSplit, true);
    const splitSeg = result.segments[1];
    assert.equal(splitSeg.kind, "split");
    assert.equal(splitSeg.branches.length, 2);
    assert.equal(splitSeg.branches[0].label, "我、小明");
    assert.equal(splitSeg.branches[1].label, "小華");
});
