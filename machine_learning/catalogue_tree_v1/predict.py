"""Fixed local sklearn adapter. No simulation labels or decisions in inference."""
import hashlib
import json
import sys
from pathlib import Path
import joblib

ROOT = Path(__file__).resolve().parent
PILOT = ROOT.parent / "five_field_experiment_v1/run-v1"
SUBJECTS = ["MATH", "SCI", "BI", "BM", "HIST"]
LABELS = ["PREPARATION_PRIORITY", "DEVELOPING_FOUNDATION", "STRONG_FOUNDATION"]
FEATURES = ["central_mean", "supporting_mean_if_mapped", "central_count", "support_count", "degree"]
VERSION = "catalogue-tree-v1"


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def sources():
    manifest = json.loads((PILOT / "manifest.json").read_bytes())
    if (manifest["version"] != "five-field-experiment-v1" or manifest["productionEnabled"] is not False
            or digest(PILOT / "source.json") != manifest["sourceSha256"]
            or digest(PILOT / "combined.joblib") != manifest["models"]["combined"]):
        raise ValueError("Original evidence mismatch")
    source = json.loads((PILOT / "source.json").read_bytes())
    records = {}
    for p in source["profiles"]:
        r = p["recordedFacts"]
        key = str(r["programmeId"]) + ":" + str(r["offeringId"])
        def group(level):
            return [s for s in SUBJECTS if p["academicProfile"][s]["emphasis"] == level]
        records[key] = dict(field=r["field"], level=r["level"], central=group("CENTRAL"),
                            support=group("SUPPORTING"), fingerprint=r["catalogueSnapshotHash"])
        if not records[key]["support"]:
            raise ValueError("Incomplete original profile")
    if len(records) != 13:
        raise ValueError("Original profile count")
    for p in json.loads((ROOT / "additional.json").read_bytes()):
        if p["key"] in records or not p["subjects"] or not set(p["subjects"]) <= set(SUBJECTS):
            raise ValueError("Invalid topic mapping")
        records[p["key"]] = dict(field=p["field"], level=p["level"], central=p["subjects"],
                                 support=[], fingerprint=p["fingerprint"])
    return records, source["gradePoints"]


def features(grades, profile, points):
    if set(grades) != set(SUBJECTS) or any(g is not None and g not in points for g in grades.values()):
        raise ValueError("Invalid grades")
    c, s = profile["central"], profile["support"]
    if not c or any(grades[k] is None for k in c+s):
        return None
    def mean(names):
        return sum(points[grades[k]] for k in names)/len(names)
    # -1 means no supporting group defined; never used for a missing grade.
    return [mean(c), mean(s) if s else -1, len(c), len(s), int(profile["level"] == "BACHELOR_DEGREE")]


def predict(items):
    profiles, points = sources()
    manifest = json.loads((ROOT / "run-v1/manifest.json").read_bytes())
    if (manifest["version"] != VERSION or manifest["features"] != FEATURES or
            digest(ROOT / "additional.json") != manifest["additional"] or
            digest(PILOT / "source.json") != manifest["pilot"] or
            digest(ROOT / "run-v1/tree.joblib") != manifest["model"]):
        raise ValueError("Artifact mismatch")
    if not 0 < len(items) <= len(profiles) or len({i["key"] for i in items}) != len(items):
        raise ValueError("Invalid batch")
    rows = []
    for item in items:
        p = profiles[item["key"]]
        row = features(item["grades"], p, points)
        if row is None or item["fingerprint"] != p["fingerprint"]:
            raise ValueError("Evidence mismatch")
        rows.append(row)
    model = joblib.load(ROOT / "run-v1/tree.joblib")
    if model.n_features_in_ != len(FEATURES) or set(model.classes_) != set(LABELS):
        raise ValueError("Invalid tree")
    return dict(version=VERSION, invoked=True, modelSha256=manifest["model"],
                predictions=[dict(key=item["key"], label=str(label), priority=LABELS.index(label), status="PREDICTED")
                             for item, label in zip(items, model.predict(rows))])


if __name__ == "__main__":
    try:
        print(json.dumps(predict(json.loads(sys.stdin.buffer.read(65536))["items"])))
    except Exception:
        sys.exit(1)
