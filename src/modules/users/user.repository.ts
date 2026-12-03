import "server-only";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { UserModel, type UserRecord, type UserRole } from "@/modules/users/user.model";

function toRecord(user: {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
}): UserRecord {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
  };
}

function isDuplicateKey(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  );
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  await connectToDatabase();
  const user = await UserModel.findOne({ email }).exec();
  return user ? toRecord(user) : null;
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  if (!mongoose.isValidObjectId(id)) {
    return null;
  }

  await connectToDatabase();
  const user = await UserModel.findById(id).exec();
  return user ? toRecord(user) : null;
}

export async function provisionUser(input: {
  email: string;
  name: string;
  role: UserRole;
}): Promise<UserRecord> {
  await connectToDatabase();

  try {
    const created = await UserModel.create(input);
    return toRecord(created);
  } catch (error) {
    if (!isDuplicateKey(error)) {
      throw error;
    }

    const existing = await UserModel.findOne({ email: input.email }).exec();
    if (!existing) {
      throw error;
    }

    return toRecord(existing);
  }
}

export async function updateUserName(id: string, name: string): Promise<void> {
  if (!mongoose.isValidObjectId(id)) {
    return;
  }

  await connectToDatabase();
  await UserModel.updateOne({ _id: id }, { $set: { name } }).exec();
}
