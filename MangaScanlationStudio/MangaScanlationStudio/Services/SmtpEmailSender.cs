using System.Net;
using System.Net.Mail;
using MangaScanlationStudio.Interfaces;

namespace MangaScanlationStudio.Services
{
    public class SmtpEmailSender : IEmailSender
    {

        private readonly IConfiguration _configuration;

        public SmtpEmailSender(IConfiguration configuration)
        {
            _configuration = configuration;
        }

        public async Task SendEmailAsync(string toEmail, string subject, string htmlBody)
        {
            var host = _configuration["Smtp:Host"];
            var port = int.Parse(_configuration["Smtp:Port"] ?? "587");
            var user = _configuration["Smtp:User"];
            var pass = _configuration["Smtp:Pass"];
            var from = _configuration["Smtp:From"] ?? user;

            if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(user))
            {
                throw new Exception("Configurazione SMTP mancante");
            }


            using var client = new SmtpClient(host, port)
            {
                EnableSsl = true,                  // IMPORTANTE: connessione sicura
                UseDefaultCredentials = false,     // IMPORTANTE: altrimenti ignora le credenziali
                Credentials = new NetworkCredential(user, pass)
            };

            var message = new MailMessage
            {
                From = new MailAddress(from),
                Subject = subject,
                Body = htmlBody,
                IsBodyHtml = true
            };

            message.To.Add(toEmail);

            await client.SendMailAsync(message);
        }

    }
}
