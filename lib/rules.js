// Validation rules shared by several API routes (route files may only export GET/POST/... in Next.js).
export const CLIENT_RULES = {
  name: "required|max:150",
  email: "nullable|email|max:190",
  phone: "nullable|max:40",
  country: "nullable|max:80",
  timezone: "nullable|max:60",
  notes: "nullable|max:2000",
};

export const SERVICE_RULES = {
  name: "required|max:120",
  category: "required|max:60",
  description: "nullable|max:1000",
  unitPrice: "required|numeric|min_value:0|max_value:100000",
  turnaroundHours: "required|integer|min_value:1|max_value:720",
};
export const SERVICE_LABELS = { unitPrice: "Unit price", turnaroundHours: "Turnaround (hours)" };

export const USER_RULES = {
  name: "required|max:120",
  email: "required|email|max:190",
  role: "required|in:admin,editor,qc",
};
