// AddStudent.jsx
import React, { useState, useEffect } from "react";
import ReactDOM from "react-dom";
import { db } from "../firebaseConfig";
import { doc, getDoc, setDoc, collection, getDocs } from "firebase/firestore";

const AddStudent = ({
  onClose,
  onAdd,
  initialData,
  subjectID,
  hideCancel = false,
  visible = true,
  validStudentIDs = [],
  role = "unknown",
}) => {
  const [step, setStep] = useState(initialData ? 2 : 1);
  const [studentID, setStudentID] = useState(initialData?.id || "");
  const [formData, setFormData] = useState({
    id: "",
    firstName: "",
    lastName: "",
    contact: "",
    rfid: "",
    guardian: "",
    guardianContact: "",
    year: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialData) {
      setFormData({
        ...initialData,
        firstName: initialData.firstName || initialData.name?.split(" ")[0] || "",
        lastName: initialData.lastName || initialData.name?.split(" ").slice(1).join(" ") || "",
        year: initialData.year || "",
      });
    }
  }, [initialData]);

  useEffect(() => {
    const fetchSubjectYear = async () => {
      if (subjectID && !initialData) {
        try {
          const subjectSnap = await getDoc(doc(db, "subjectList", subjectID));
          if (subjectSnap.exists()) {
            const subject = subjectSnap.data();
            setFormData((prev) => ({ ...prev, year: subject.yearLevel || "" }));
          }
        } catch (err) {
          console.error("Error fetching subject data:", err);
        }
      }
    };
    fetchSubjectYear();
  }, [subjectID, initialData]);

  const isFormValid = () => {
    return formData.firstName && formData.lastName && formData.rfid && formData.year;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleIDCheck = async () => {
    if (!studentID.trim()) return setError("Student ID is required.");

    const isAdmin = role === "admin";
    const isIDInMasterList = validStudentIDs.includes(studentID.trim());

    if (!isAdmin && subjectID && !isIDInMasterList) {
      return setError("Only existing students in master list can be added.");
    }

    setError("");
    setLoading(true);

    try {
      const studentRef = doc(db, "students", studentID);
      const studentSnap = await getDoc(studentRef);

      if (!initialData && !subjectID && studentSnap.exists()) {
        setError("This ID already exists in the master list.");
        setLoading(false);
        return;
      }

      if (studentSnap.exists()) {
        const data = studentSnap.data();
        if (!initialData && subjectID) {
          const subjRef = doc(db, "subjectList", subjectID, "students", studentID);
          const subjSnap = await getDoc(subjRef);
          if (subjSnap.exists()) {
            setError("Student already enrolled in subject.");
          } else {
            await setDoc(subjRef, { id: studentID });
            onAdd({ id: studentID });
          }
          setLoading(false);
          return;
        }

        setFormData({
          id: studentID,
          ...data,
          firstName: data.firstName || data.name?.split(" ")[0] || "",
          lastName: data.lastName || data.name?.split(" ").slice(1).join(" ") || "",
          year: data.year || formData.year || "",
        });
      } else {
        setFormData((prev) => ({ ...prev, id: studentID }));
      }

      setStep(2);
    } catch (err) {
      console.error("Error checking student ID:", err);
      setError("Error checking student ID.");
    }
    setLoading(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const studentRef = doc(db, "students", formData.id);
      if (!initialData) {
        const exists = await getDoc(studentRef);
        if (exists.exists()) return setError("ID already exists in master list.");
      }

      const snap = await getDocs(collection(db, "students"));
      const rfidExists = snap.docs.some(
        (doc) => doc.data().rfid === formData.rfid && doc.id !== formData.id
      );
      if (rfidExists) return setError("RFID already used by another student.");

      await setDoc(studentRef, formData, { merge: true });

      if (!initialData && subjectID) {
        const subjectRef = doc(db, "subjectList", subjectID, "students", formData.id);
        const link = await getDoc(subjectRef);
        if (!link.exists()) await setDoc(subjectRef, { id: formData.id });
      }

      onAdd(formData);
    } catch (err) {
      console.error("Error submitting form:", err);
      setError("Failed to submit student data.");
    }
  };

  if (!visible) return null;

  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-sm flex justify-center items-center px-4">
      <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-md">
        <h2 className="text-xl font-bold mb-4">
          {initialData ? "Edit Student" : step === 1 ? "Enter Student ID" : "Student Details"}
        </h2>

        {step === 1 ? (
          <div className="space-y-4">
            <input
              name="studentID"
              placeholder="Student ID"
              value={studentID}
              onChange={(e) => setStudentID(e.target.value)}
              className="w-full border px-3 py-2 rounded"
            />
            {error && <p className="text-red-600 text-sm">{error}</p>}
            <div className="flex justify-end gap-2">
              {!hideCancel && (
                <button onClick={onClose} className="bg-gray-400 text-white px-4 py-2 rounded hover:bg-gray-500">
                  Cancel
                </button>
              )}
              <button
                onClick={handleIDCheck}
                className="bg-blue-700 text-white px-6 py-2 rounded hover:bg-blue-800"
              >
                {loading ? "Checking..." : "Next"}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              name="id"
              value={formData.id}
              disabled
              className="w-full border px-3 py-2 rounded bg-gray-100"
            />
            {["firstName", "lastName", "contact", "rfid", "guardian", "guardianContact"].map((field) => (
              <input
                key={field}
                name={field}
                placeholder={field.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}
                value={formData[field]}
                onChange={handleChange}
                className="w-full border px-3 py-2 rounded"
              />
            ))}
            <select
              name="year"
              value={formData.year}
              onChange={handleChange}
              className="w-full border px-3 py-2 rounded"
            >
              <option value="">Select Year Level</option>
              <option value="1st Year">1st Year</option>
              <option value="2nd Year">2nd Year</option>
              <option value="3rd Year">3rd Year</option>
              <option value="4th Year">4th Year</option>
            </select>
            {error && <p className="text-red-600 text-sm">{error}</p>}
            <div className="flex justify-end gap-2">
              {!hideCancel && (
                <button
                  type="button"
                  onClick={onClose}
                  className="bg-gray-400 text-white px-4 py-2 rounded hover:bg-gray-500"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={!isFormValid()}
                className={`px-6 py-2 rounded font-medium ${isFormValid() ? "bg-blue-700 text-white hover:bg-blue-800" : "bg-gray-300 text-gray-600 cursor-not-allowed"}`}
              >
                {initialData ? "Update" : "Add Student"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};

export default AddStudent;
