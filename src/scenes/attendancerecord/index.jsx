import React, { useEffect, useState } from "react";
import SidebarAdmin from "../global/SidebarAdmin";
import TopbarAdmin from "../global/TopbarAdmin";
import { MdSearch } from "react-icons/md";
import { db } from "../../firebaseConfig";
import {
  collection,
  getDocs,
  doc,
  getDoc,
} from "firebase/firestore";

const AttendanceRecord = () => {
  const getToday = () => new Date().toISOString().split("T")[0];
  const [selectedDate, setSelectedDate] = useState(getToday());
  const [searchTerm, setSearchTerm] = useState("");
  const [attendanceRows, setAttendanceRows] = useState([]);
  const [subjectList, setSubjectList] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedRemark, setSelectedRemark] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [yearLevels, setYearLevels] = useState([]);

  useEffect(() => {
    const fetchSubjects = async () => {
      const snap = await getDocs(collection(db, "subjectList"));
      const subjects = snap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setSubjectList(subjects);
      setYearLevels(["1st Year", "2nd Year", "3rd Year", "4th Year"]);
    };

    fetchSubjects();
  }, []);

  useEffect(() => {
    const fetchAttendance = async () => {
      if (!selectedDate || subjectList.length === 0) {
        setAttendanceRows([]);
        return;
      }

      const allRecords = [];

      for (const subj of subjectList) {
        const subjectId = subj.id;
        const studentSnap = await getDocs(
          collection(doc(db, "attendance", selectedDate), subjectId)
        );

        for (const snap of studentSnap.docs) {
          const data = snap.data();
          const studentId = data.studentId;

          let studentName = data.studentName || "";

          if (!studentName && studentId) {
            const studentDoc = await getDoc(doc(db, "students", studentId));
            if (studentDoc.exists()) {
              const stu = studentDoc.data();
              studentName =
                studentName ||
                `${stu.firstName || ""} ${stu.lastName || ""}`.trim();
            }
          }

          let timeIn = "—";
          if (
            data.timestamp &&
            typeof data.timestamp === "object" &&
            typeof data.timestamp.toDate === "function"
          ) {
            timeIn = data.timestamp.toDate().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });
          }

          const subjectName = subj.subject || data.subject || "Unknown";
          const yearLevel = subj.yearLevel || "N/A";

          allRecords.push({
            ...data,
            studentId,
            studentName: studentName || "Unknown",
            yearLevel,
            date: selectedDate,
            subject: subjectName,
            subjectId,
            timeIn,
            remark: data.remark || "Absent",
          });
        }
      }

      setAttendanceRows(allRecords);
    };

    fetchAttendance();
  }, [selectedDate, subjectList]);

  const filteredRows = attendanceRows.filter((row) => {
    const searchMatch = `${row.studentId} ${row.studentName} ${row.subject}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase());

    const subjectMatch = selectedSubject ? row.subject === selectedSubject : true;
    const remarkMatch = selectedRemark ? row.remark === selectedRemark : true;
    const yearMatch = selectedYear ? row.yearLevel === selectedYear : true;

    return searchMatch && subjectMatch && remarkMatch && yearMatch;
  });

  const getRemarkTextColor = (remark) => {
    switch (remark) {
      case "Present":
        return "text-green-600";
      case "Late":
        return "text-yellow-600";
      case "Absent":
        return "text-red-600";
      default:
        return "text-gray-600";
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setSelectedSubject("");
    setSelectedRemark("");
    setSelectedYear("");
  };

  const subjectOptions = subjectList.map((s) => s.subject).filter(Boolean);

  return (
    <div className="flex flex-col min-h-screen bg-gray-100">
      <TopbarAdmin />
      <div className="flex flex-grow">
        <SidebarAdmin />
        <div className="flex-1 p-6">
          <h1 className="text-3xl font-semibold mb-6">Attendance Record</h1>

          <div className="flex justify-between items-center mb-4 gap-4 flex-wrap">
            <div className="flex items-center border rounded-md px-3 py-2 bg-white shadow-md w-64">
              <MdSearch className="text-gray-500" />
              <input
                type="text"
                placeholder="Search"
                className="outline-none px-2 w-full"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="border rounded px-2 py-1 shadow-sm text-sm"
            >
              <option value="">All Subjects</option>
              {subjectOptions.map((subj, i) => (
                <option key={i} value={subj}>{subj}</option>
              ))}
            </select>

            <select
              value={selectedRemark}
              onChange={(e) => setSelectedRemark(e.target.value)}
              className="border rounded px-2 py-1 shadow-sm text-sm"
            >
              <option value="">All Remarks</option>
              <option value="Present">Present</option>
              <option value="Late">Late</option>
              <option value="Absent">Absent</option>
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="border rounded px-2 py-1 shadow-sm text-sm"
            >
              <option value="">All Year Levels</option>
              {yearLevels.map((year, i) => (
                <option key={i} value={year}>{year}</option>
              ))}
            </select>

            <button
              onClick={clearFilters}
              className="text-sm text-blue-600 border border-blue-500 rounded px-3 py-1 hover:bg-blue-50"
            >
              Clear Filters
            </button>

            <div className="flex items-center bg-white border rounded-md px-3 py-2 shadow-md">
              <label className="text-gray-700 font-medium mr-2">Date:</label>
              <input
                type="date"
                className="outline-none text-sm"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>
          </div>

          <div className="overflow-x-auto shadow rounded-lg bg-white">
            <table className="min-w-full border border-gray-300 text-left text-sm">
              <thead className="bg-gray-100 font-semibold">
                <tr>
                  <th className="border px-4 py-2">Date</th>
                  <th className="border px-4 py-2">Student ID</th>
                  <th className="border px-4 py-2">Student Name</th>
                  <th className="border px-4 py-2">Subject</th>
                  <th className="border px-4 py-2">Year Level</th>
                  <th className="border px-4 py-2">Time In</th>
                  <th className="border px-4 py-2">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row, index) => {
                  const remarkColor = getRemarkTextColor(row.remark);

                  return (
                    <tr key={index} className="border-t hover:bg-gray-50">
                      <td className="border px-4 py-2">{row.date}</td>
                      <td className="border px-4 py-2">{row.studentId}</td>
                      <td className="border px-4 py-2">{row.studentName}</td>
                      <td className="border px-4 py-2">{row.subject}</td>
                      <td className="border px-4 py-2">{row.yearLevel}</td>
                      <td className="border px-4 py-2">{row.timeIn}</td>
                      <td className={`border px-4 py-2 font-medium ${remarkColor}`}>
                        {row.remark}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AttendanceRecord;
