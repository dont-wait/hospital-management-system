import "server-only";
import { apiSSR, getConfig } from "@/axios";
import type { AdminDashboard, ApiResponse } from "@/types";

export class AdminService {
  static async getDashboard(token?: string): Promise<AdminDashboard> {
    const { data } = await apiSSR.get<ApiResponse<AdminDashboard>>(
      "/admin/dashboard",
      getConfig(token),
    );
    return data.data;
  }
}
