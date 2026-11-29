import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/useAuth";
import { profileService } from "@/features/profile/services/profileService";
export function useProfile(){const {user}=useAuth();return useQuery({queryKey:["profile",user?.id],queryFn:()=>profileService.getMyProfile(user!.id),enabled:Boolean(user)});}
