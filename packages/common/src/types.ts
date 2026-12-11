import { z } from "zod";

export const CreateUserSchema = z.object({
  email: z.email(),
  password: z
    .string()
    .min(8, { message: "Password must be at least 8 characters!" })
    .max(72, { message: "Password must be at most 72 characters!" }),
  name: z
    .string()
    .min(1, { message: "Name is required!" })
    .max(100, { message: "Name is too long!" }),
});

// No minimum here: older rules allowed shorter passwords, and refusing them
// before checking locked those people out of their own accounts.
export const SignInSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(200),
});

export const CreateRoomSchema = z.object({
  name: z
    .string()
    .min(1, { message: "Room name is required." })
    .max(50, { message: "Room name cannot exceed 50 characters." }),
  password: z.string().max(72, { message: "Room password cannot exceed 72 characters." }).optional(),
});
