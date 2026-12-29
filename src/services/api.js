import axios from "axios";
import { clearSessionStorage } from "../utils/storage";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      (error.response?.status === 401 || error.response?.status === 403) &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;
      try {
        const storedRefreshToken = localStorage.getItem('refreshToken');

        if (!storedRefreshToken) {
          throw new Error('No refresh token');
        }

        // Call the refresh endpoint directly to avoid the shadowing bug
        const refreshResponse = await axios.post(
          `${import.meta.env.VITE_API_BASE_URL}/user/refresh-token`,
          {},
          { headers: { Authorization: `Bearer ${storedRefreshToken}` } }
        );

        const newAccessToken = refreshResponse.data?.data?.accessToken || refreshResponse.data?.accessToken;

        if (newAccessToken) {
          localStorage.setItem("accessToken", newAccessToken);
          api.defaults.headers.common["Authorization"] = `Bearer ${newAccessToken}`;
          originalRequest.headers["Authorization"] = `Bearer ${newAccessToken}`;
          return api(originalRequest);
        }

        throw new Error('No access token in refresh response');
      } catch (refreshError) {
        clearSessionStorage();
        window.location.href = "/login";
        return Promise.reject(refreshError);
      }
    }

    if (error.response?.status === 500) {
      return Promise.reject(error);
    }

    return Promise.reject(error);
  }
);

export const refreshToken = async () => {
  const token = localStorage.getItem("refreshToken");
  try {
    const response = await axios.post(
      `${import.meta.env.VITE_API_BASE_URL}/user/refresh-token`,
      {},
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const login = async (email, password) => {
  try {
    const response = await api.post("/user/login", {
      email,
      password,
      role_id: 1,
    });

    if (response.data.status && response.data.data) {
      const { accessToken, refreshToken, expiresAt } = response.data.data;
      localStorage.setItem("accessToken", accessToken);
      localStorage.setItem("refreshToken", refreshToken);
      localStorage.setItem("expiresAt", expiresAt);
      localStorage.setItem("companyId", response.data.data.companyId);

      return response.data;
    }
    throw new Error(response.data.message || "Login failed");
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const logout = async () => {
  try {
    const response = await api.post("/user/logout");
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getTherapists = async () => {
  try {
    const response = await api.get("/user/getTherapists");
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const createTherapist = async (data) => {
  try {
    const response = await api.post("/user/createTherapist", data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getProdeskTherapists = async (params = {}) => {
  try {
    const response = await api.get("/user/getProdeskTherapists", { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const createProdeskTherapist = async (data) => {
  try {
    const response = await api.post("/user/createTherapist", { ...data, role_id: 4 });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getAllCompanies = async (params = {}) => {
  try {
    const response = await api.get("/company/getAllCompanies", { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getCompanyEmployees = async (companyId, params) => {
  const response = await api.get(`/company/getCompanyEmployees`, {
    params: {
      company_id: companyId,
      page: params.page,
      limit: params.limit,
    },
  });
  return response.data;
};

export const createEmployee = async (data) => {
  try {
    const response = await api.post("/company/createEmployee", data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const bulkCreateEmployees = async (file, companyId) => {
  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("company_id", companyId);

    const response = await api.post("/company/bulkCreateEmployees", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getDepartments = async () => {
  try {
    const response = await api.get("/company/getDepartments");
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const createCompany = async (data) => {
  try {
    const response = await api.post("/company/createCompany", data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const createArticle = async (formData) => {
  try {
    const response = await api.post('/article/createArticle', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const updateArticle = async (data) => {
  try {
    const response = await api.put("/article/updateArticle", data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const uploadArticleImage = async (file) => {
  try {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post("/upload/article", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const createAssessment = async (data) => {
  try {
    // If there's an ID, it's an update operation
    if (data.id) {
      return await updateAssessment(data);
    }
    const response = await api.post(`/assessments/createAssessment`, data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const updateAssessment = async (data) => {
  try {
    const response = await api.put(`/assessments/updateAssessment`, data);
    return response.data;
  } catch (error) {
    console.error("Update assessment error:", error);
    throw error.response?.data || error;
  }
};

export const getAllAssessments = async (params = {}) => {
  try {
    const response = await api.get(`/assessments/getAllAssessments`, {
      params: {
        page: params.page || 1,
        limit: params.limit || 10,
      },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getAllWorkshops = async (params = {}) => {
  try {
    const response = await api.get(`/workshop/getAllWorkshops`, {
      params: {
        page: params.page || 1,
        limit: params.limit || 10,
        search_term: params.search_term || '',
        start_date: params.start_date || '',
        end_date: params.end_date || '',
      },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const updateWorkshop = async (data) => {
  try {
    const response = await api.put(`/workshop/updateWorkshop`, data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const deleteWorkshop = async (data) => {
  try {
    const response = await api.delete(`/workshop/deleteWorkshop/${data.id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const uploadWorkshopFiles = async (workshopId, coverImage, pdf) => {
  try {
    const formData = new FormData();
    formData.append("workshopId", workshopId);

    if (coverImage) {
      formData.append("coverImage", coverImage);
    }

    if (pdf) {
      formData.append("pdf", pdf);
    }

    const response = await api.post("/uploads/workshop/files", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const createWorkshop = async (data) => {
  try {
    const response = await api.post(`/workshop/createWorkshop`, data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getAllWorkshopSchedules = async (params = {}) => {
  try {
    const response = await api.get(`/workshop/getAllWorkshopSchedules`, {
      params: {
        page: params.page || 1,
        limit: params.limit || 10,
        search_term: params.search_term || '',
        ...params,
      },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const scheduleWorkshop = async (data) => {
  try {
    const response = await api.post(`/workshop/scheduleWorkshop`, data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getArticles = async (params = {}) => {
  try {
    const response = await api.get(`/article/getArticles`, {
      params: {
        page: params.page || 1,
        limit: params.limit || 10,
        search_term: params.search_term || '',
      },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getGalleryItems = async (params = {}) => {
  try {
    const queryParams = {
      page: params.page || 1,
      limit: params.limit || 10,
      type: params.type,
      search_term: params.search_term || '',
    };

    // Add conditional parameters
    if (params.companyId !== undefined) {
      queryParams.companyId = params.companyId;
    }

    if (params.showUnassigned !== undefined) {
      queryParams.showUnassigned = params.showUnassigned;
    }

    const response = await api.get(`/getGalleryItems`, {
      params: queryParams
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const uploadGalleryItem = async (formData) => {
  try {
    // Send the formData directly with the file included
    const response = await api.post('/uploadGalleryItem', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const updateGalleryItem = async (data) => {
  try {
    const response = await api.put(`/updateGalleryItem`, data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const uploadMediaFile = async (file) => {
  try {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post("/uploads/gallery", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const getSoundscapes = async (params = {}) => {
  try {
    const response = await api.get(`/soundscapes/getSoundscapes`, {
      params: {
        page: params.page || 1,
        limit: params.limit || 10,
      },
    });
    return response.data;
  }
  catch (error) {
    throw error.response?.data || error;
  }
}

export const createSoundscape = async (formData) => {
  try {
    // Ensure we're sending with multipart/form-data header for file uploads
    const response = await api.post(`/soundscapes/createSoundscape`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }
  catch (error) {
    throw error.response?.data || error;
  }
}

export const deleteSoundscape = async (soundscapeId) => {
  try {
    const response = await api.delete('/soundscapes/deleteSoundscape', {
      params: {
        soundscapeId: soundscapeId
      }
    });
    return response.data;
  }
  catch (error) {
    throw error.response?.data || error;
  }
}

export const metricsData = async () => {
  try {
    const response = await api.get(`/dashboard/metrics`);
    return response.data;
  }
  catch (error) {
    throw error.response?.data || error;
  }
}

export const getTrends = async () => {
  try {
    const response = await api.get(`/analytics/trends`);
    return response.data;
  }
  catch (error) {
    throw error.response?.data || error;
  }
}

export const updateTherapist = async (therapistId, data) => {
  try {
    const response = await api.put(`/user/updateTherapist/${therapistId}`, data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const deleteTherapist = async (therapistId) => {
  try {
    const response = await api.delete(`/user/deleteTherapist/${therapistId}`);
    return response.data;
  }
  catch (error) {
    throw error.response?.data || error;
  }
}

export const rescheduleWorkshop = async (scheduleId, newStartTime, newEndTime) => {
  try {
    const response = await api.put(`/workshop/rescheduleWorkshop`, {
      schedule_id: scheduleId,
      new_start_time: newStartTime,
      new_end_time: newEndTime
    });
    return response.data;
  }
  catch (error) {
    throw error.response?.data || error;
  }
}

export const cancelWorkshopSchedule = async (scheduleId) => {
  try {
    const response = await api.put(`/workshop/cancelWorkshopSchedule`, {
      schedule_id: scheduleId
    });
    return response.data;
  }
  catch (error) {
    throw error.response?.data || error;
  }
}

export const deleteArticle = async (articleId) => {
  try {
    const response = await api.delete(`/article/deleteArticle/${articleId}`);
    return response.data;
  }
  catch (error) {
    throw error.response?.data || error;
  }
}

export const deleteGalleryItem = async (galleryItemId) => {
  try {
    const response = await api.delete(`/deleteGalleryItem/${galleryItemId}`);
    return response.data;
  }
  catch (error) {
    throw error.response?.data || error;
  }
}

export const assignResourcesToCompany = async (data) => {
  try {
    const response = await api.post("/assignToCompany", data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getCompanyAnalytics = async (params = {}) => {
  try {
    const response = await api.get("/company/analytics", { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getCompanyList = async (params = {}) => {
  try {
    const response = await api.get("/company/getCompanyList", {params});
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}


export const getAnnouncements = async (params = {}) => {
  try {
    const response = await api.get("/announcements/list", {params});
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const createAnnouncement = async (data) => {
  try {
    const response = await api.post("/announcements/create", data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const updateAnnouncement = async (data) => {
  try {
    const response = await api.put("/announcements/update", data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const deleteAnnouncement = async (announcementId) => {
  try {
    const response = await api.delete(`/announcements/delete/${announcementId}`);
    return response.data;
  }
  catch (error) {
    throw error.response?.data || error;
  }
}

export const deactivatedCompanies = async (params = {}) => {
  try {
    const response = await api.get("/company/deactivatedCompanies", {params});
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const deactivationRequests = async (params = {}) => {
  try {
    const response = await api.get("/company/deactivationRequests", {params});
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const processDeactivationRequest = async (data) => {
  try {
    const response = await api.post("/company/processDeactivationRequest", data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const getFeedback = async (params = {}) => {
  try {
    const response = await api.get("/company/getFeedback", { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const getRewards = async (params = {}) => {
  try {
    const response = await api.get("/rewards/getAllRewards", { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const createReward = async (formData) => {
  try {
    const response = await api.post("/rewards/createReward", formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const updateReward = async (formData) => {
  try {
    const rewardId = formData.get('id');
    if (!rewardId) {
      throw new Error('Reward ID is required for update');
    }
    const response = await api.put(`/rewards/${rewardId}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const deleteReward = async (id) => {
  try {
    if (!id) {
      throw new Error('Reward ID is required for deletion');
    }
    const response = await api.delete(`/rewards/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const removeEmployee = async (data) => {
  try {
    const response = await api.delete(`/company/removeEmployee`, {data});
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const updateWorkshopScheduleStatus = async (data) => {
  try {
    const response = await api.put(`/workshop/updateWorkshopScheduleStatus`, data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

// Get all FAQ items
export const getQnA = async () => {
  try {
    const response = await api.get("/qna/list");
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

// Create a new FAQ item
export const createQnA = async (data) => {
  try {
    const response = await api.post("/qna/create", data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

// Update an existing FAQ item
export const updateQnA = async (data) => {
  try {
    const response = await api.put("/qna/update", data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

// Delete a FAQ item
export const deleteQnA = async (id) => {
  try {
    const response = await api.delete(`/qna/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const getActivityLogs = async (params = {}) => {
  try {
    const response = await api.get("/logs/list", { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const getAssessmentsList = async () => {
  try {
    const response = await api.get("/assessments/list");
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const deleteAssessment = async (id) => {
  try {
    const response = await api.delete(`/assessments/deleteAssessment/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const getAssessmentCompletionList = async (params = {}) => {
  try {
    const response = await api.get("/assessments/getAssessmentCompletionList", { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}


export const getUserAssessmentResponses = async (params = {}) => {
  try {
    const response = await api.get(`/assessments/responses/${params.assessmentId}`, { 
      params: {
        user_id: params.user_id
      } 
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const getSuperAdminList = async () => {
  try {
    const response = await api.get("/user/getSuperadmins");
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const generateReport = async (companyId, dateParams = {}) => {
  try {
    const params = {};
    
    // Add date range parameters if provided
    if (dateParams.startDate) params.start_date = dateParams.startDate;
    if (dateParams.endDate) params.end_date = dateParams.endDate;
    
    const response = await api.get(`company/reports/wellbeing/email/${companyId}`, { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  } 
}

export const getCompanyReport = async (companyId, dateParams = {}) => {
  try {
    const params = {};
    
    // Add date range parameters if provided
    if (dateParams.startDate) params.start_date = dateParams.startDate;
    if (dateParams.endDate) params.end_date = dateParams.endDate;
    
    // Request regular JSON response (not blob)
    const response = await api.get(`company/reports/wellbeing/${companyId}`, { params });
    
    // Return the entire response
    return response.data;
  } catch (error) {
    throw error;
  } 
};


export const deleteCompany = async (companyId) => {
  try {
    const response = await api.delete(`/company/delete/${companyId}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const createSuperAdmin = async (data) => {
  try {
    const response = await api.post("/user/createSuperadmin", data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const changePassword = async (data) => {
  console.log("Data for change password: ", data);
  const response = await api.post(`/user/changePassword`, data);
  return response.data;
};

export const deleteSuperadmin = async (superadminId) => {
  try {
    const response = await api.delete(`/user/deleteSuperadmin/${superadminId}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
}

export const forgotPassword = async (email) => {
  try {
    const response = await api.post("/user/forgotPassword", {
      email,
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const resetPasswordWithToken = async (token, newPassword) => {
  try {
    const response = await api.post(`/user/resetPassword`, {
      token,
      new_password: newPassword,
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

// ── ProDesk Superadmin APIs ───────────────────────────────────────────────────

export const prodeskGetOverview = async () => {
  try {
    const response = await api.post('/prodesk-admin/get-overview', {});
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetRevenue = async (start_date, end_date) => {
  try {
    const response = await api.post('/prodesk-admin/get-revenue', { start_date, end_date });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetActiveUsers = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/get-active-users', {
      page: params.page || 1,
      limit: params.limit || 20,
      search: params.search || '',
      plan_type: params.plan_type || '',
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetDiscontinuedUsers = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/get-discontinued-users', {
      page: params.page || 1,
      limit: params.limit || 20,
      search: params.search || '',
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetTherapistById = async (therapist_id) => {
  try {
    const response = await api.post('/prodesk-admin/get-therapist-by-id', { therapist_id });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetTherapists = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/get-therapists', {
      page: params.page || 1,
      limit: params.limit || 20,
      search: params.search || '',
      plan_type: params.plan_type || '',
      subscription_status: params.subscription_status || '',
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetFeedback = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/get-feedback', {
      page: params.page || 1,
      limit: params.limit || 20,
      search: params.search || '',
      status: params.status || '',
      start_date: params.start_date || '',
      end_date: params.end_date || '',
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskUpdateFeedbackStatus = async (data) => {
  try {
    const response = await api.post('/prodesk-admin/update-feedback-status', data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetDeactivatedAccounts = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/get-deactivated-accounts', {
      page: params.page || 1,
      limit: params.limit || 20,
      search: params.search || '',
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetOfferEmails = async (params = {}) => {
  try {
    const payload = {
      page: params.page || 1,
      limit: params.limit || 20,
      search: params.search || '',
      is_used: params.is_used ?? null,
    };
    if (params.offer_id != null) payload.offer_id = params.offer_id;
    const response = await api.post('/prodesk-admin/get-offer-emails', payload);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskEditOfferEmail = async (data) => {
  try {
    const response = await api.post('/prodesk-admin/edit-offer-email', data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskAddOfferEmails = async (offer_id, emails) => {
  try {
    const response = await api.post('/prodesk-admin/add-offer-emails', { offer_id, emails });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetOfferTags = async () => {
  try {
    const response = await api.post('/prodesk-admin/get-offer-tags', {});
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskCreateOfferTag = async (data) => {
  try {
    const response = await api.post('/prodesk-admin/create-offer-tag', data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetOffers = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/get-offers', {
      page: params.page || 1,
      limit: params.limit || 20,
      search: params.search || '',
      tag_id: params.tag_id || null,
      is_active: params.is_active ?? null,
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskCreateOffer = async (data) => {
  try {
    const response = await api.post('/prodesk-admin/create-offer', data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskUpdateOffer = async (data) => {
  try {
    const response = await api.post('/prodesk-admin/update-offer', data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetOfferDetail = async (offer_id) => {
  try {
    const response = await api.post('/prodesk-admin/get-offer-detail', { offer_id });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskUploadOfferEmails = async (offer_id, file) => {
  try {
    const formData = new FormData();
    formData.append('offer_id', offer_id);
    formData.append('file', file);
    const response = await api.post('/prodesk-admin/upload-offer-emails', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetBankAccountList = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/getBankAccountList', {
      page: params.page || 1,
      limit: params.limit || 20,
      search: params.search || '',
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetBankAccountById = async (therapist_id) => {
  try {
    const response = await api.post('/prodesk-admin/getBankAccountById', { therapist_id });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetBankAccountLogs = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/getBankAccountLogs', {
      therapist_id: params.therapist_id,
      page: params.page || 1,
      limit: params.limit || 20,
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetReferrals = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/get-referrals', {
      page: params.page || 1,
      limit: params.limit || 20,
      search: params.search || '',
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetReferralDetail = async (therapist_id) => {
  try {
    const response = await api.post('/prodesk-admin/get-referral-detail', { therapist_id });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetPendingPayouts = async () => {
  try {
    const response = await api.post('/prodesk-admin/get-pending-payouts', {});
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskProcessPayout = async (data) => {
  try {
    const response = await api.post('/prodesk-admin/process-payout', data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetSessions = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/get-sessions', {
      page: params.page || 1,
      limit: params.limit || 20,
      therapist_id: params.therapist_id || null,
      start_date: params.start_date || '',
      end_date: params.end_date || '',
      status: params.status || '',
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetConsentLogs = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/get-consent-logs', {
      page: params.page || 1,
      limit: params.limit || 20,
      actor_type: params.actor_type || undefined,
      consent_type: params.consent_type || undefined,
      therapist_id: params.therapist_id || undefined,
      start_date: params.start_date || undefined,
      end_date: params.end_date || undefined,
      search: params.search || undefined,
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetSubscriptions = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/get-subscriptions', {
      page: params.page || 1,
      limit: params.limit || 20,
      search: params.search || '',
      plan_type: params.plan_type || '',
      status: params.status || '',
      billing_cycle: params.billing_cycle || '',
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetSubscriptionDetail = async (subscription_id) => {
  try {
    const response = await api.post('/prodesk-admin/get-subscription-detail', { subscription_id });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetPayments = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/get-payments', {
      page: params.page || 1,
      limit: params.limit || 20,
      search: params.search || '',
      status: params.status || '',
      payment_for: params.payment_for || '',
      start_date: params.start_date || '',
      end_date: params.end_date || '',
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetPaymentDetail = async (payment_id) => {
  try {
    const response = await api.post('/prodesk-admin/get-payment-detail', { payment_id });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

// ── Therapist Catalogue Resources ────────────────────────────────────────────

export const getCatalogueResources = async (params = {}) => {
  try {
    const response = await api.get('/getCatalogueResources', { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const uploadCatalogueResource = async (formData) => {
  try {
    const response = await api.post('/uploadCatalogueResource', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const deleteCatalogueResource = async (resource_id) => {
  try {
    const response = await api.post('/deleteCatalogueResource', { resource_id });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

// ── Prodesk Notification Broadcast ───────────────────────────────────────────
// Recipient picker reuses getProdeskTherapists (users JOIN therapists only —
// one row per therapist) instead of the subscription-joined admin list.

export const prodeskSendNotification = async (data) => {
  try {
    const response = await api.post('/prodesk-admin/sendNotification', data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetSentNotifications = async (params = {}) => {
  try {
    const response = await api.post('/prodesk-admin/getSentNotifications', {
      page: params.page || 1,
      limit: params.limit || 20,
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskGetNotificationDetail = async (batch_id) => {
  try {
    const response = await api.post('/prodesk-admin/getNotificationDetail', { batch_id });
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

// ── Prodesk Maintenance Mode ─────────────────────────────────────────────────

export const prodeskGetMaintenanceMode = async () => {
  try {
    const response = await api.post('/prodesk-admin/getMaintenanceMode', {});
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

export const prodeskSetMaintenanceMode = async (data) => {
  try {
    const response = await api.post('/prodesk-admin/setMaintenanceMode', data);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};



// ─── Therapy Platform applications (verification team) ─────────────────────
const prodeskAdminPost = async (path, body = {}) => {
  try {
    const response = await api.post(`/prodesk-admin/${path}`, body);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};
export const prodeskGetApplications = (params = {}) =>
  prodeskAdminPost('get-applications', { status: params.status || 'needs_review', search: params.search || '', page: params.page || 1, limit: params.limit || 20 });
export const prodeskGetApplication = (application_id) => prodeskAdminPost('get-application', { application_id });
export const prodeskStartApplicationReview = (application_id, take = false) => prodeskAdminPost('start-application-review', { application_id, take });
export const prodeskSaveApplicationCheck = (data) => prodeskAdminPost('save-application-check', data);
export const prodeskAddApplicationNote = (application_id, note) => prodeskAdminPost('add-application-note', { application_id, note });
export const prodeskGetApplicationDocumentLink = (document_id) => prodeskAdminPost('get-application-document-link', { document_id });
export const prodeskDecideApplication = (data) => prodeskAdminPost('decide-application', data);
