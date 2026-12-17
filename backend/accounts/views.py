from rest_framework import status
from rest_framework.generics import CreateAPIView, RetrieveUpdateAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from config.throttles import SafeScopedRateThrottle

from .serializers import LoginSerializer, LogoutSerializer, RegisterSerializer, UserSerializer


class RegisterView(CreateAPIView):
    # POST /api/auth/register/ : public, so anyone can create an account.
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    # No authentication, so a stale or bad token in the header cannot block sign-up.
    authentication_classes = []
    # Strict "auth" rate (20/min per IP, see settings). Replaces the default per-user throttle.
    throttle_classes = [SafeScopedRateThrottle]
    throttle_scope = 'auth'


class LoginView(TokenObtainPairView):
    # POST /api/auth/login/ : SimpleJWT's login view (public), using our serializer
    # so the email is matched in lowercase.
    serializer_class = LoginSerializer
    throttle_classes = [SafeScopedRateThrottle]
    throttle_scope = 'auth'


class RefreshView(TokenRefreshView):
    # POST /api/auth/token/refresh/ : SimpleJWT's refresh view, subclassed only to add the
    # same "auth" throttle (we can't edit the library's own class).
    throttle_classes = [SafeScopedRateThrottle]
    throttle_scope = 'auth'


class LogoutView(APIView):
    # POST /api/auth/logout/ : needs a logged-in user (the default permission).
    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)  # a missing or malformed body is a 400

        try:
            # Building a RefreshToken also checks it is valid, not expired and not already blacklisted.
            token = RefreshToken(serializer.validated_data['refresh'])
        except TokenError:
            return Response({'refresh': ['Invalid or expired token.']}, status=status.HTTP_400_BAD_REQUEST)

        # A user may only log out their own token.
        if str(token['user_id']) != str(request.user.pk):
            return Response({'refresh': ['Invalid or expired token.']}, status=status.HTTP_400_BAD_REQUEST)

        token.blacklist()  # saved in the database, so this refresh token can never be used again
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(RetrieveUpdateAPIView):
    # GET and PATCH /api/auth/me/ : the logged-in user's own account.
    serializer_class = UserSerializer
    # The docs only list GET and PATCH, so PUT is switched off.
    http_method_names = ['get', 'patch', 'head', 'options']

    def get_object(self):
        # No id in the URL: the user is always the one in the token, so nobody else's account is reachable.
        return self.request.user
