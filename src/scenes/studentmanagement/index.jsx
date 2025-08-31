import React, { useState, useEffect } from 'react';
import SidebarAdmin from '../global/SidebarAdmin';
import TopbarAdmin from '../global/TopbarAdmin';
import { MdSearch, MdEdit, MdDelete } from "react-icons/md";
import { db } from '../../firebaseConfig';
import { collection, getDocs, deleteDoc, doc } from 'firebase/firestore';
import AddStudent from '../../components/AddStudent';

const StudentManagement = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [students, setStudents] = useState([]);
  const [editingStudent, setEditingStudent] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const fetchStudents = async () => {
    const snapshot = await getDocs(collection(db, "students"));
    const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    setStudents(data);
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const handleDelete = async (studentId) => {
    await deleteDoc(doc(db, "students", studentId));
    setStudents(prev => prev.filter(student => student.id !== studentId));
  };

  const handleEdit = (student) => {
    setEditingStudent(student);
    setShowModal(true);
  };

  const handleUpdate = (updatedStudent) => {
    setStudents(prev => prev.map((s) => (s.id === updatedStudent.id ? updatedStudent : s)));
    setShowModal(false);
    setEditingStudent(null);
  };

  const filteredStudents = students.filter(
    (student) =>
      (student.firstName + " " + student.lastName).toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.id.includes(searchTerm)
  );

  return (
    <div className="flex flex-col min-h-screen">
      <TopbarAdmin />
      <div className="flex flex-grow">
        <SidebarAdmin />
        <div className="flex-1 p-6">
          <h1 className="text-2xl mb-4">Student Management</h1>

          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center border rounded-md px-3 py-2 bg-white shadow-md w-1/3">
              <MdSearch className="text-gray-500" />
              <input
                type="text"
                placeholder="Search"
                className="outline-none px-2 w-full"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button
              className="bg-[#0057A4] text-white px-4 py-2 rounded-md shadow-md hover:bg-[#004080] transition"
              onClick={() => {
                setEditingStudent(null);
                setShowModal(true);
              }}
            >
              Add Student
            </button>
          </div>

          <table className="w-full border-collapse border border-black">
            <thead>
              <tr className="bg-gray-200">
                <th className="border border-black px-4 py-2">Name</th>
                <th className="border border-black px-4 py-2">ID Number</th>
                <th className="border border-black px-4 py-2">Year Level</th>
                <th className="border border-black px-4 py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length > 0 ? (
                filteredStudents.map((student) => (
                  <tr key={student.id} className="border border-black">
                    <td className="border border-black px-4 py-2">{`${student.firstName || ''} ${student.lastName || ''}`}</td>
                    <td className="border border-black px-4 py-2">{student.id}</td>
                    <td className="border border-black px-4 py-2">{student.year || student.yearLevel || 'N/A'}</td>
                    <td className="border border-black px-4 py-2 text-center">
                      <button className="text-blue-600 hover:text-blue-800 mx-2" onClick={() => handleEdit(student)}>
                        <MdEdit size={20} />
                      </button>
                      <button
                        className="text-red-600 hover:text-red-800 mx-2"
                        onClick={() => handleDelete(student.id)}
                      >
                        <MdDelete size={20} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="text-center py-4 text-gray-500 italic">
                    No matching students found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {showModal && (
            <AddStudent
              onClose={() => setShowModal(false)}
              onAdd={handleUpdate}
              initialData={editingStudent}
              hideCancel={false}
              subjectID={null}
              visible={showModal}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentManagement;
