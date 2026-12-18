"""Read Windows' per-process output meter for this test Chrome's PIDs only. Never record audio."""
import json,sys,time
from pycaw.pycaw import AudioUtilities,IAudioMeterInformation
pids={int(x) for x in sys.argv[1:]}
meters=[s._ctl.QueryInterface(IAudioMeterInformation) for s in AudioUtilities.GetAllSessions() if s.ProcessId in pids]
samples=[]
for i in range(50):
    samples.append(max((m.GetPeakValue() for m in meters),default=0))
    time.sleep(.012)
print(json.dumps(dict(matched=len(meters),maximum=max(samples),average=sum(samples)/len(samples))))
