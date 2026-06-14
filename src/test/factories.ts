export type MockClub = {
  id: string;
  name: string;
  slug: string;
  description: string;
};

export type MockUser = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "coach" | "member";
};

export type MockMember = {
  id: string;
  clubId: string;
  userId: string;
  status: "active" | "inactive";
};

export function createMockClub(overrides: Partial<MockClub> = {}): MockClub {
  return {
    id: "club_1",
    name: "Downtown Sports Club",
    slug: "downtown-sports-club",
    description: "A friendly club for weekly training and matches.",
    ...overrides,
  };
}

export function createMockUser(overrides: Partial<MockUser> = {}): MockUser {
  return {
    id: "user_1",
    name: "Alex Morgan",
    email: "alex@example.com",
    role: "member",
    ...overrides,
  };
}

export function createMockMember(overrides: Partial<MockMember> = {}): MockMember {
  return {
    id: "member_1",
    clubId: "club_1",
    userId: "user_1",
    status: "active",
    ...overrides,
  };
}
