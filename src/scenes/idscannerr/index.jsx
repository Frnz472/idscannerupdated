import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import {
  doc,
  getDoc,
  getDocs,
  query,
  collection,
  where,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "../../firebaseConfig";

const IDScanner = () => {
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showStudentCard, setShowStudentCard] = useState(null);
  const navigate = useNavigate();

  // live clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchStudentData = async (rfidTag) => {
    try {
      const q = query(collection(db, "students"), where("rfid", "==", rfidTag));
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        const docSnap = querySnapshot.docs[0];
        return { id: docSnap.id, ...docSnap.data() };
      }
      return null;
    } catch (err) {
      console.error("Error fetching student data:", err);
      setError("Error fetching student data. Please try again.");
      return null;
    }
  };

  const getCurrentSubjectsInSession = async () => {
    const now = new Date();
    const currentDay = now.toLocaleDateString("en-US", { weekday: "short" });
    const currentTime = now.toTimeString().slice(0, 5);

    const subjectsSnapshot = await getDocs(collection(db, "subjectList"));
    const activeSubjects = [];

    subjectsSnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (
        data.active !== false &&
        data.days?.includes(currentDay) &&
        data.startTime <= currentTime &&
        currentTime <= data.endTime
      ) {
        activeSubjects.push({ id: docSnap.id, ...data });
      }
    });

    return activeSubjects;
  };

  const logAttendance = async (subjectId, studentId, studentData) => {
    const today = new Date().toISOString().split("T")[0];
    const dayRef = doc(db, "attendance", today);
    const attendanceCol = collection(db, "attendance", today, subjectId);
    const attendanceDocRef = doc(attendanceCol, studentId);

    const existing = await getDoc(attendanceDocRef);
    if (existing.exists()) return false;

    await setDoc(dayRef, { Date: today }, { merge: true });

    const now = new Date();
    const [startHour, startMin] = (studentData._subjectStartTime || "00:00")
      .split(":")
      .map(Number);
    const startTime = new Date();
    startTime.setHours(startHour, startMin + 15, 0, 0);
    const remark = now > startTime ? "Late" : "Present";

    await setDoc(attendanceDocRef, {
      subjectId,
      subjectName: studentData._subjectName || "",
      studentId,
      timestamp: Timestamp.now(),
      name: `${studentData.firstName} ${studentData.lastName}`,
      rfid: studentData.rfid,
      year: studentData.year || studentData.yearLevel || "N/A",
      date: today,
      time: now.toLocaleTimeString(),
      remark,
    });
    return true;
  };

  const handleRFIDDetection = useCallback(
    async (rfidTag) => {
      if (isScanning) return;

      // Reset states at new scan
      setIsScanning(true);
      setError(null);
      setSuccess(null);
      setShowStudentCard(null);

      const studentData = await fetchStudentData(rfidTag);
      const subjects = await getCurrentSubjectsInSession();

      if (!studentData) {
        setError("Student not found in database.");
        setIsScanning(false);
        return;
      }

      if (subjects.length > 0) {
        let found = false;

        for (const subject of subjects) {
          const studentsCol = collection(db, "subjectList", subject.id, "students");
          const studentDocs = await getDocs(studentsCol);
          const enrolledStudentIds = studentDocs.docs.map((doc) => doc.id);

          if (enrolledStudentIds.includes(studentData.id)) {
            studentData._subjectName = subject.subject;
            studentData._subjectStartTime = subject.startTime;

            const logged = await logAttendance(
              subject.subjectCode,
              studentData.id,
              studentData
            );
            if (!logged) {
              setError(`Already scanned for ${subject.subject} today.`);
              break;
            }

            const now = new Date();
            setSuccess(`Scanned for ${subject.subject}`);
            setShowStudentCard({
              name: `${studentData.firstName} ${studentData.lastName}`,
              year: studentData.year || studentData.yearLevel || "N/A",
              subject: subject.subject,
              time: now.toLocaleTimeString(),
            });
            found = true;

            // Auto-hide popup after 5s
            setTimeout(() => setShowStudentCard(null), 5000);
            break;
          }
        }

        if (!found) {
          setError("Student is not enrolled in a subject for this session.");
        }
      } else {
        setError("No active subject sessions at this time.");
      }

      setIsScanning(false);
    },
    [isScanning]
  );

  // RFID scanner input (keyboard simulation)
  useEffect(() => {
    let rfidBuffer = "";
    let timeout = null;

    const handleKeyDown = (e) => {
      if (timeout) clearTimeout(timeout);

      if (/^\d$/.test(e.key)) {
        rfidBuffer += e.key;
      }

      if (e.key === "Enter" && rfidBuffer.length > 0) {
        handleRFIDDetection(rfidBuffer.trim());
        rfidBuffer = "";
      }

      timeout = setTimeout(() => {
        rfidBuffer = "";
      }, 2000);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (timeout) clearTimeout(timeout);
    };
  }, [isScanning, handleRFIDDetection]);

  useEffect(() => {
    if (error || success) {
      const timer = setTimeout(() => {
        setError(null);
        setSuccess(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [error, success]);

  const backdash = () => navigate("/dashboard");

  return (
    <div className="flex flex-col items-center justify-start min-h-screen bg-gradient-to-b from-gray-200 to-gray-100 relative">
      {/* Header */}
      <header className="w-full bg-white text-gray-800 py-4 shadow-md text-center text-xl font-semibold flex items-center justify-between px-4">
        <button onClick={backdash} className="flex items-center text-gray-700 hover:text-blue-500">
          <ArrowBackIcon className="mr-2" /> Back
        </button>
        <span>STI College Vigan</span>
        <div className="w-10" />
      </header>

      {/* Main card */}
      <div className="bg-white rounded-xl shadow-lg w-full max-w-xl mt-16 p-6 flex flex-col items-center">
        {/* Blue banner */}
        <div className="bg-blue-600 text-white w-full py-3 text-center rounded-lg font-semibold text-lg">
          TAP RFID CARD TO TIME IN / TIME OUT
        </div>

        {/* Clock */}
        <div className="text-center my-6">
          <p className="text-4xl font-bold">
            {currentTime.toLocaleTimeString()}
          </p>
          <p className="text-gray-600 mt-2 text-lg">
            {currentTime.toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>

        {/* System message */}
        <div
          className={`w-full py-3 text-center rounded-lg font-medium mb-6 ${
            isScanning
              ? "bg-blue-100 text-blue-700"
              : error
              ? "bg-red-100 text-red-700"
              : success
              ? "bg-green-100 text-green-700"
              : "bg-blue-100 text-blue-700"
          }`}
        >
          {isScanning
            ? "Scanning..."
            : error
            ? error
            : success
            ? success
            : "Waiting for scan..."}
        </div>

        {/* Removed Time In/Time Out buttons */}
      </div>

      {/* Popup Student Card */}
      {showStudentCard && (
        <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-40">
          <div className="bg-white p-6 rounded-xl shadow-2xl text-center w-96 animate-fade-in-up">
            <h2 className="text-2xl font-bold text-gray-800 mb-2">
              {showStudentCard.name}
            </h2>
            <p className="text-gray-600 text-lg">Year: {showStudentCard.year}</p>
            <p className="text-gray-600 text-lg">Subject: {showStudentCard.subject}</p>
            <p className="text-gray-600 text-lg mt-2">Login Time: {showStudentCard.time}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default IDScanner;