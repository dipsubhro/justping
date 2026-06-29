import { useNavigate } from "react-router-dom"
import { AuthModal } from "@/components/AuthModal"

export default function LoginModal() {
  const navigate = useNavigate()

  return (
    <AuthModal
      open
      defaultView="login"
      onOpenChange={(open) => {
        if (!open) {
          navigate(-1)
        }
      }}
    />
  )
}
