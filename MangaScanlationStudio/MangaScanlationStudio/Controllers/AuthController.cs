using MangaScanlationStudio.Exceptions;
using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Response;
using MangaScanlationStudio.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Serilog;

namespace MangaScanlationStudio.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {

        private readonly AuthService _authService;

        private IConfiguration _configuration;

        public AuthController(AuthService authService, IConfiguration configuration)
        {
            _authService = authService;
            _configuration = configuration;
        }

        // ================== REGISTER ==================
        [HttpPost("register")]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> Register([FromBody] RegisterUserDto registerDto)
        {
            if (!ModelState.IsValid)
            {
                var firstError = ModelState
                    .SelectMany(kvp => kvp.Value!.Errors.Select(e => new { field = kvp.Key, message = e.ErrorMessage }))
                    .FirstOrDefault();

                return BadRequest(firstError ?? new { field = "form", message = "Dati non validi." });
            }

            var firstName = registerDto.FirstName?.Trim() ?? "";
            var lastName = registerDto.LastName?.Trim() ?? "";

            if (firstName.Length is < 2 or > 50)
                return BadRequest(new { field = "firstName", message = "Il nome deve avere tra 2 e 50 caratteri." });

            if (lastName.Length is < 2 or > 50)
                return BadRequest(new { field = "lastName", message = "Il cognome deve avere tra 2 e 50 caratteri." });

            try
            {
                var success = await _authService.RegisterUser(registerDto);

                return success
                    ? Ok(new
                    {
                        message = "Registrazione completata. Controlla la tua email per confermare l'account."
                    })
                    : BadRequest(new { field = "form", message = "Errore durante la registrazione" });
            }
            catch (CheckException ex)
            {
                return Conflict(new { field = ex.Field, message = ex.Message });
            }
            catch (Exception)
            {
                return StatusCode(500, new { field = "server", message = "Errore interno. Riprova più tardi." });
            }
        }

        // ================== CONFIRM EMAIL ==================
        [HttpPost("confirm-email")]
        public async Task<IActionResult> ConfirmEmail([FromBody] ConfirmEmailDto dto)
        {
            try
            {
                await _authService.ConfirmEmailAsync(dto);

                return Ok(new
                {
                    message = "Email confermata con successo. Ora puoi effettuare il login."
                });
            }
            catch (CheckException ex)
            {
                // es. field = "token", message = "Invalid token."
                return BadRequest(new { field = ex.Field, message = ex.Message });
            }
            catch (Exception ex)
            {
                // per debug interno
                Log.Error(ex, "Errore durante la conferma email");
                return StatusCode(500, new { field = "server", message = "Errore interno. Riprova più tardi." });
            }
        }




        // ================== LOGIN ==================
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginUserDto loginDto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                // Nota per me futuro:
                // - se va bene → AuthService.Login ritorna un AuthResponseDto pieno
                // - se qualcosa va storto:
                //      * UnauthorizedAccessException con Message = "EmailNotConfirmed" / "InvalidPassword" / "UserNotFound"
                //      * altre eccezioni → errore 500 qui sotto

                var authResponse = await _authService.Login(loginDto);

                return Ok(authResponse);
            }
            catch (UnauthorizedAccessException ex)
            {
                // Qui decido io il messaggio da mandare al frontend in base al "codice" nel Message.
                // Questo mi permette di tenere i messaggi utente tutti qui nel controller.

                if (ex.Message == "EmailNotConfirmed")
                {
                    // Email non confermata → messaggio dedicato
                    return Unauthorized(new
                    {
                        Message = "Devi confermare la tua email prima di effettuare il login."
                    });
                }

                // Per tutti gli altri casi (user non trovato, password sbagliata, ecc.)
                // mantengo il messaggio generico che il front già si aspetta.
                return Unauthorized(new
                {
                    Message = "Email o password errate"
                });
            }
            catch (Exception ex)
            {
                // Errori imprevisti → 500 generico
                return StatusCode(500, ex.Message);
            }
        }


        // ================== REFRESH TOKEN ==================
        [HttpPost("refresh")]
        public async Task<IActionResult> Refresh([FromBody] RefreshTokenRequestDto refreshDto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                AuthResponseDto authResponse = await _authService.RefreshTokenAsync(refreshDto.RefreshToken);
                return Ok(authResponse);
            }
            catch (UnauthorizedAccessException)
            {
                return Unauthorized(new { Message = "Refresh token non valido o scaduto" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, ex.Message);
            }
        }

        // ================== LOGOUT ==================
        [Authorize]
        [HttpPost("logout")]
        public async Task<IActionResult> Logout(LogoutDto logout)
        {
            try
            {

                await _authService.Logout(logout.RefreshToken);

                return Ok(new { Message = "Logout effettuato con successo" });
            }
            catch (UnauthorizedAccessException)
            {
                return Unauthorized(new { Message = "Refresh token non valido o scaduto" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, ex.Message);
            }
        }

        // ================== CHECKING EMAIL ==================
        [HttpGet("checkEmail")]
        public async Task<IActionResult> CheckEmail(string email)
        {
            if (string.IsNullOrEmpty(email))
            {
                return Ok(new { avaible = false });
            }

            var available = await _authService.IsEmailAvailableAsync(email);
            return Ok(new { available });

        }


        // ================== CHECKING USERNAME ==================
        [HttpGet("checkUsername")]
        public async Task<IActionResult> CheckUsername(string username)
        {
            if (string.IsNullOrEmpty(username))
            {
                return Ok(new { avaible = false });
            }

            var available = await _authService.IsUsernameAvailableAsync(username);
            return Ok(new { available });

        }

        // ================== FORGOT PASSWORD ================== // NEW
        [HttpPost("forgot-password")]
        public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var frontendBase = _configuration["Frontend:BaseUrl"] ?? "https://localhost:3000";
            var resetUrlBase = $"{frontendBase.TrimEnd('/')}/reset-password";

            await _authService.ForgotPasswordAsync(dto, resetUrlBase);

            // Risposta neutra per sicurezza
            return Ok(new { message = "Se esiste un account associato a questa email, ti abbiamo inviato le istruzioni per il reset." });
        }

        // ================== RESET PASSWORD ================== // NEW
        [HttpPost("reset-password")]
        public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                await _authService.ResetPasswordAsync(dto);
                return Ok(new { message = "Password aggiornata con successo." });
            }
            catch (CheckException ex)
            {
                return BadRequest(new { field = ex.Field, message = ex.Message });
            }
            catch
            {
                return StatusCode(500, "Errore interno durante il reset della password.");
            }
        }


    }
}
