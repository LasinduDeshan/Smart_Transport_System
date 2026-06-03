using UserService.Entities;

namespace UserService.Services;

public interface IJwtService
{
    string GenerateToken(User user);
}
