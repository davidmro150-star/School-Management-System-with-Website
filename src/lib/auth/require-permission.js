
import { auth } from "@/lib/auth";
import { hasRolePermission } from "@/lib/auth/permissions";

export async function requirePermission(request, resource, action) {
  try {
    // 1. Get the authenticated user's session.
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    // 2. Reject unauthenticated requests.
    if (!session?.user) {
      return {
        authorized: false,
        response: Response.json(
          {
            success: false,
            message: "Authentication required. Please log in.",
          },
          { status: 401 }
        ),
      };
    }

    // 3. Validate the requested permission.
    if (
      typeof resource !== "string" ||
      typeof action !== "string" ||
      !hasRolePermission(session.user.role, resource, action)
    ) {
      return {
        authorized: false,
        response: Response.json(
          {
            success: false,
            message: "You do not have permission to perform this action.",
          },
          { status: 403 }
        ),
      };
    }

    // 4. Return the authenticated session and user.
    return {
      authorized: true,
      session: session,
      user: session.user,
    };
  } catch (error) {
    console.error("Permission verification error:", error);

    return {
      authorized: false,
      response: Response.json(
        {
          success: false,
          message: "Unable to verify permissions. Please try again.",
        },
        { status: 500 }
      ),
    };
  }
}

