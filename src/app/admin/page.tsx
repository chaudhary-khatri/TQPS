"use client";

import React, { useState } from "react";
import dynamic from 'next/dynamic';
import AdminTabs from "./components/AdminTabs";
import { DeleteConfirmationModal } from "./components/DeleteModal";

// 1. Define the interface for components that receive the delete handler
interface AdminComponentProps {
  onDeleteRequest: (id: string, type: string, title?: string) => void;
}

// A simple loading spinner component that matches the UI theme.
const LoadingSpinner = () => (
  <div className="flex w-full justify-center items-center p-20">
    <div className="w-10 h-10 border-4 border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin"></div>
  </div>
);

// 2. Pass the interface to the dynamic imports using generics <AdminComponentProps>
// This ensures TypeScript knows these components accept 'onDeleteRequest'
const Repository = dynamic<AdminComponentProps>(() => import('./repository/page'), {
  loading: () => <LoadingSpinner />,
});

const DashboardPage = dynamic(() => import('./dashboard/page'), {
  loading: () => <LoadingSpinner />,
});

const BlogsPage = dynamic<AdminComponentProps>(() => import('./blogs/page'), {
  loading: () => <LoadingSpinner />,
});

const SubmissionsPage = dynamic<AdminComponentProps>(() => import('./submissions/page'), {
  loading: () => <LoadingSpinner />,
});

// AINotesPage doesn't receive the prop, so it doesn't need the generic
const AINotesPage = dynamic(() => import('./ai-notes/page'), {
  loading: () => <LoadingSpinner />,
});

// REMOVED: ContactsPage dynamic import
// Why: The Contacts component requires data props (contacts list, counts) which are 
// managed internally by AdminTabs.tsx. It cannot be instantiated here without that data.

export default function AdminPage() {
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean;
    id?: string;
    type?: string;
    title?: string;
  }>({ open: false });

  const handleDeleteRequest = (id: string, type: string, title?: string) => {
    setDeleteModal({ open: true, id, type, title });
  };

  const handleDeleteConfirm = () => {
    console.log("Confirming delete for:", deleteModal);
    // In a real app, you would trigger a delete function here based on the 'type'
    // e.g. if (type === 'blog') deleteBlog(id)...
    setDeleteModal({ open: false });
  };

  const handleDeleteCancel = () => {
    setDeleteModal({ open: false });
  };

  return (
    <>
      <DeleteConfirmationModal
        isOpen={deleteModal.open}
        title={`Delete this ${deleteModal.type || 'item'}?`}
        onCancel={handleDeleteCancel}
        onConfirm={handleDeleteConfirm}
      />

      <AdminTabs
        repositoryContent={<Repository onDeleteRequest={handleDeleteRequest} />}
        dashboardContent={<DashboardPage />}
        blogsContent={<BlogsPage onDeleteRequest={handleDeleteRequest} />}
        // REMOVED: contactsContent prop. AdminTabs manages contacts internally.
        submissionsContent={<SubmissionsPage onDeleteRequest={handleDeleteRequest} />}
        aiNotesContent={<AINotesPage />} 
      />
    </>
  );
}