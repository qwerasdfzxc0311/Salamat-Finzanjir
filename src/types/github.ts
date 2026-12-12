export interface AuthConfig {
  configured: boolean;
  hasClientId: boolean;
  hasClientSecret: boolean;
  callbackUrl: string;
}

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  bio: string | null;
  company: string | null;
  location: string | null;
  blog: string | null;
  public_repos: number;
  total_private_repos?: number;
  owned_private_repos?: number;
  followers: number;
  following: number;
  created_at: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  fork: boolean;
  html_url: string;
  clone_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  default_branch: string;
  updated_at: string;
  pushed_at: string | null;
  topics?: string[];
  license?: {
    spdx_id: string;
    name: string;
  } | null;
  owner: {
    login: string;
    avatar_url: string;
  };
}

export interface GitHubEvent {
  id: string;
  type: string;
  created_at: string;
  repo: {
    name: string;
  };
  payload?: {
    action?: string;
    ref?: string;
    ref_type?: string;
    size?: number;
    commits?: Array<{ message: string; sha: string }>;
  };
}

export interface DashboardData {
  user: GitHubUser;
  repos: GitHubRepo[];
  starredRepos: GitHubRepo[];
  starredIds: number[];
  events: GitHubEvent[];
}
