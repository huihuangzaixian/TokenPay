using FreeSql;
using TokenPay.Domains;
using TokenPay.Helper;

namespace TokenPay.BgServices
{
    /// <summary>
    /// 将历史订单（非 Pending 状态且超过保留天数）从主库迁移到 archive.db，
    /// 迁移完成后对主库执行 VACUUM，释放磁盘空间、保持主库精简。
    /// </summary>
    public class OrderArchiveService : BackgroundService
    {
        private readonly ILogger<OrderArchiveService> _logger;
        private readonly IConfiguration _configuration;
        private readonly IFreeSql _mainDb;
        private readonly ArchiveDb _archiveDb;

        public OrderArchiveService(
            ILogger<OrderArchiveService> logger,
            IConfiguration configuration,
            IFreeSql mainDb,
            ArchiveDb archiveDb)
        {
            _logger = logger;
            _configuration = configuration;
            _mainDb = mainDb;
            _archiveDb = archiveDb;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            var enabled = _configuration.GetValue("Archive:Enable", true);
            if (!enabled)
            {
                _logger.LogInformation("订单归档服务未启用（Archive:Enable=false），服务退出。");
                return;
            }

            _archiveDb.FreeSql.CodeFirst.SyncStructure<TokenOrders>();

            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);

            var interval = TimeSpan.FromHours(_configuration.GetValue("Archive:IntervalHours", 24));

            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    await ArchiveOnceAsync(stoppingToken);
                }
                catch (OperationCanceledException)
                {
                    break;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "订单归档任务执行失败");
                }

                try
                {
                    await Task.Delay(interval, stoppingToken);
                }
                catch (OperationCanceledException)
                {
                    break;
                }
            }
        }

        private async Task ArchiveOnceAsync(CancellationToken stoppingToken)
        {
            var keepDays = _configuration.GetValue("Archive:KeepDays", 30);
            var batchSize = _configuration.GetValue("Archive:BatchSize", 500);
            var vacuum = _configuration.GetValue("Archive:VacuumMainDb", true);
            var cutoff = DateTime.Now.AddDays(-keepDays);

            _logger.LogInformation("开始订单归档：保留 {days} 天，截止时间 {cutoff:yyyy-MM-dd HH:mm:ss}", keepDays, cutoff);

            var mainRepo = _mainDb.GetRepository<TokenOrders>();
            var totalArchived = 0;

            while (!stoppingToken.IsCancellationRequested)
            {
                var batch = await mainRepo.Select
                    .Where(x => x.Status != OrderStatus.Pending)
                    .Where(x => x.CreateTime < cutoff)
                    .OrderBy(x => x.CreateTime)
                    .Take(batchSize)
                    .ToListAsync(stoppingToken);

                if (batch.Count == 0) break;

                await _archiveDb.FreeSql.InsertOrUpdate<TokenOrders>()
                    .SetSource(batch)
                    .ExecuteAffrowsAsync(stoppingToken);

                var ids = batch.Select(x => x.Id).ToList();
                var deleted = await mainRepo.Select
                    .Where(x => ids.Contains(x.Id))
                    .ToDelete()
                    .ExecuteAffrowsAsync(stoppingToken);

                totalArchived += deleted;
                _logger.LogInformation("归档批次完成：迁移 {copied} 条，主库删除 {deleted} 条", batch.Count, deleted);

                if (batch.Count < batchSize) break;

                await Task.Delay(500, stoppingToken);
            }

            if (totalArchived > 0)
            {
                _logger.LogInformation("本次归档共 {total} 条订单", totalArchived);

                if (vacuum)
                {
                    try
                    {
                        _logger.LogInformation("开始对主库执行 VACUUM 以释放空间...");
                        await _mainDb.Ado.ExecuteNonQueryAsync("VACUUM;");
                        _logger.LogInformation("主库 VACUUM 完成");
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "主库 VACUUM 失败（可忽略，将在下次归档时再次尝试）");
                    }
                }
            }
            else
            {
                _logger.LogInformation("没有需要归档的订单");
            }
        }
    }
}
